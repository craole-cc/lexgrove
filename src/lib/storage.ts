// On-device storage keys, plus the one-time migration from the previous
// brand's keys, so existing learners keep their progress, streaks and
// settings after the rename to Lexgrove. Safe to run on every app load:
// once migrated (or when there is nothing to migrate) it is a no-op.

export const STORAGE_KEY = "lexgrove-v1";
export const LEGACY_STORAGE_KEY = "phrasecraft-v1";
export const LAST_SESSION_KEY = "lexgrove-last-session";
export const LEGACY_LAST_SESSION_KEY = "phrasecraft-last-session";

export const SESSION_COOKIE = "lg-session";
export const ROLE_COOKIE = "lg-role";
export const LEGACY_SESSION_COOKIE = "pc-session";
export const LEGACY_ROLE_COOKIE = "pc-role";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function migrateOne(storage: StorageLike, next: string, legacy: string): void {
  const current = storage.getItem(next);
  const old = storage.getItem(legacy);
  if (old && !current) storage.setItem(next, old);
  if (old) storage.removeItem(legacy);
}

/** Move pre-rename localStorage data to the Lexgrove keys. Idempotent. */
export function migrateLegacyStorage(storage: StorageLike): void {
  try {
    migrateOne(storage, STORAGE_KEY, LEGACY_STORAGE_KEY);
    migrateOne(storage, LAST_SESSION_KEY, LEGACY_LAST_SESSION_KEY);
  } catch {
    /* storage unavailable (private mode) — the app falls back to defaults */
  }
}

/**
 * Copy any legacy session/role cookies to the new names so an existing
 * signed-in (demo) session survives the rename, then clear the old cookies.
 */
export function migrateLegacyCookies(doc: { cookie: string } = document): void {
  try {
    const read = (name: string) =>
      doc.cookie
        .split("; ")
        .find((c) => c.startsWith(`${name}=`))
        ?.slice(name.length + 1);
    const clear = (name: string) => {
      doc.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
    };
    const session = read(LEGACY_SESSION_COOKIE);
    if (session) {
      if (!read(SESSION_COOKIE)) {
        doc.cookie = `${SESSION_COOKIE}=${session}; path=/; max-age=2592000; samesite=lax`;
      }
      clear(LEGACY_SESSION_COOKIE);
    }
    const role = read(LEGACY_ROLE_COOKIE);
    if (role) {
      if (!read(ROLE_COOKIE)) {
        doc.cookie = `${ROLE_COOKIE}=${role}; path=/; max-age=2592000; samesite=lax`;
      }
      clear(LEGACY_ROLE_COOKIE);
    }
  } catch {
    /* cookies unavailable */
  }
}
