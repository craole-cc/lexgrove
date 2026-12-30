import { describe, expect, it } from "vitest";
import {
  newWordState,
  schedule,
  masteryBand,
  retrievability,
  intervalForStability,
} from "@/lib/srs";
import type { Rating } from "@/lib/types";

const at = (iso: string) => new Date(iso);

function graduate(rating: Rating = 3) {
  let s = newWordState("w1", at("2026-01-01T08:00:00Z"));
  s = schedule(s, rating, at("2026-01-01T08:00:00Z"));
  return s;
}

describe("FSRS scheduler", () => {
  it("Again on a new word schedules a 10-minute relearn and keeps it learning", () => {
    const s = schedule(
      newWordState("w1", at("2026-01-01T08:00:00Z")),
      1,
      at("2026-01-01T08:00:00Z"),
    );
    expect(s.state).toBe("learning");
    expect(
      new Date(s.dueAt).getTime() - at("2026-01-01T08:00:00Z").getTime(),
    ).toBe(10 * 60_000);
    expect(s.reps).toBe(1);
  });

  it("Good graduates a new word into review with a multi-day interval", () => {
    const s = graduate(3);
    expect(s.state).toBe("review");
    expect(s.intervalDays).toBeGreaterThan(1);
  });

  it("Easy graduates with a longer interval than Hard", () => {
    expect(graduate(4).intervalDays).toBeGreaterThan(graduate(2).intervalDays);
  });

  it("orders review intervals Hard < Good < Easy", () => {
    let base = graduate(3);
    base = { ...base, stability: 10, state: "review", reps: 4 };
    const when = at("2026-01-11T08:00:00Z");
    const hard = schedule(base, 2, when);
    const good = schedule(base, 3, when);
    const easy = schedule(base, 4, when);
    expect(hard.intervalDays).toBeLessThan(good.intervalDays);
    expect(good.intervalDays).toBeLessThan(easy.intervalDays);
  });

  it("Again after graduation collapses stability and counts a lapse", () => {
    let s = graduate(3);
    s = { ...s, stability: 10 };
    const again = schedule(s, 1, at("2026-01-20T08:00:00Z"));
    expect(again.stability).toBeLessThan(10);
    expect(again.lapses).toBeGreaterThanOrEqual(1);
    expect(again.state).toBe("relearning");
  });

  it("difficulty moves with rating and stays within 1..10", () => {
    let s = graduate(3);
    for (let i = 0; i < 10; i++) s = schedule(s, 1, at("2026-02-01T08:00:00Z"));
    expect(s.difficulty).toBeLessThanOrEqual(10);
    for (let i = 0; i < 15; i++) s = schedule(s, 4, at("2026-02-02T08:00:00Z"));
    expect(s.difficulty).toBeGreaterThanOrEqual(1);
  });

  it("retrievability decays with elapsed time and interval matches 90% retention", () => {
    expect(retrievability(10, 0)).toBeCloseTo(1);
    expect(retrievability(10, 5)).toBeLessThan(retrievability(10, 1));
    expect(retrievability(8, intervalForStability(8))).toBeCloseTo(0.9, 1);
  });

  it("mastery band progresses new → learning → review → mastered", () => {
    expect(masteryBand(undefined)).toBe("new");
    const fresh = newWordState("w1");
    expect(masteryBand(fresh)).toBe("new");
    const learning = schedule(fresh, 1);
    expect(masteryBand(learning)).toBe("learning");
    let s = graduate(3);
    expect(masteryBand(s)).toBe("learning"); // graduated, but fewer than 3 reps
    s = { ...s, reps: 3 };
    expect(masteryBand(s)).toBe("review");
    s = { ...s, stability: 40, reps: 8 };
    expect(masteryBand(s)).toBe("mastered");
  });
});
