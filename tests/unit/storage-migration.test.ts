import { describe, expect, it } from "vitest";
import {
  LEGACY_LAST_SESSION_KEY,
  LEGACY_STORAGE_KEY,
  LAST_SESSION_KEY,
  STORAGE_KEY,
  migrateLegacyCookies,
  migrateLegacyStorage,
} from "@/lib/storage";

/** Minimal in-memory Storage stand-in (jsdom storage may be unavailable). */
function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

describe("pre-rename localStorage migration", () => {
  it("moves existing progress to the new key and clears the legacy one", () => {
    const storage = fakeStorage({ [LEGACY_STORAGE_KEY]: '{"streak":4}' });
    migrateLegacyStorage(storage);
    expect(storage.getItem(STORAGE_KEY)).toContain('"streak":4');
    expect(storage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });

  it("also migrates the last-session snapshot", () => {
    const storage = fakeStorage({ [LEGACY_LAST_SESSION_KEY]: '{"at":"t"}' });
    migrateLegacyStorage(storage);
    expect(storage.getItem(LAST_SESSION_KEY)).toContain('"at"');
    expect(storage.getItem(LEGACY_LAST_SESSION_KEY)).toBeNull();
  });

  it("never overwrites newer data with a stale legacy copy", () => {
    const storage = fakeStorage({
      [STORAGE_KEY]: '{"fresh":true}',
      [LEGACY_STORAGE_KEY]: '{"stale":true}',
    });
    migrateLegacyStorage(storage);
    expect(storage.getItem(STORAGE_KEY)).toContain("fresh");
    expect(storage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });

  it("is a no-op when there is nothing to migrate, and is idempotent", () => {
    const storage = fakeStorage();
    migrateLegacyStorage(storage);
    migrateLegacyStorage(storage);
    expect(storage.dump()).toEqual({});
  });

  it("survives a throwing storage backend", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => migrateLegacyStorage(broken)).not.toThrow();
  });
});

/** Minimal cookie-jar fake with real document.cookie set/get semantics. */
function fakeCookieDoc(initial: string) {
  const jar = new Map<string, string>();
  for (const part of initial.split("; ")) {
    const [name, value] = part.split("=");
    if (name) jar.set(name, value ?? "");
  }
  const doc = {
    get cookie() {
      return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    set cookie(raw: string) {
      const [pair, ...attrs] = raw.split("; ");
      const [name, value] = pair.split("=");
      const expired = attrs.some((a) => a.trim() === "max-age=0");
      if (expired) jar.delete(name);
      else jar.set(name, value ?? "");
    },
  };
  return doc;
}

describe("pre-rename cookie migration (demo sessions)", () => {
  it("copies legacy session/role cookies onto the lg-* names and clears them", () => {
    const doc = fakeCookieDoc("pc-session=demo; pc-role=admin; other=1");
    migrateLegacyCookies(doc);
    expect(doc.cookie).toContain("lg-session=demo");
    expect(doc.cookie).toContain("lg-role=admin");
    expect(doc.cookie).not.toContain("pc-session");
    expect(doc.cookie).not.toContain("pc-role");
    expect(doc.cookie).toContain("other=1");
  });

  it("keeps an existing new cookie and still clears the legacy one", () => {
    const doc = fakeCookieDoc("lg-session=fresh; pc-session=stale");
    migrateLegacyCookies(doc);
    expect(doc.cookie).toContain("lg-session=fresh");
    expect(doc.cookie).not.toContain("stale");
  });

  it("does nothing when no legacy cookies are present", () => {
    const doc = fakeCookieDoc("lg-session=demo");
    migrateLegacyCookies(doc);
    expect(doc.cookie).toBe("lg-session=demo");
  });
});
