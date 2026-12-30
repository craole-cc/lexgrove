import { describe, expect, it } from "vitest";
import {
  dayKey,
  calculateStreak,
  previousDayKey,
  lastNDays,
} from "@/lib/streak";

describe("timezone-aware streaks", () => {
  it("dayKey uses the given timezone, not UTC", () => {
    // 2026-01-01T02:00Z is still 2025-12-31 in Jamaica (UTC-5) but 2026-01-01 in Auckland.
    const instant = new Date("2026-01-01T02:00:00Z");
    expect(dayKey(instant, "America/Jamaica")).toBe("2025-12-31");
    expect(dayKey(instant, "Pacific/Auckland")).toBe("2026-01-01");
    expect(dayKey(instant, "UTC")).toBe("2026-01-01");
  });

  it("counts consecutive days ending today", () => {
    const days = ["2026-03-05", "2026-03-06", "2026-03-07", "2026-03-08"];
    expect(calculateStreak(days, "2026-03-08")).toBe(4);
  });

  it("keeps yesterday's streak alive before today's study", () => {
    const days = ["2026-03-06", "2026-03-07"];
    expect(calculateStreak(days, "2026-03-08")).toBe(2);
  });

  it("breaks after a missed day", () => {
    const days = ["2026-03-04", "2026-03-05", "2026-03-07"];
    expect(calculateStreak(days, "2026-03-08")).toBe(1);
    expect(calculateStreak(["2026-03-01"], "2026-03-08")).toBe(0);
  });

  it("handles DST spring-forward day keys in America/New_York", () => {
    // DST starts 2026-03-08 in US zones; local calendar days still step by one.
    expect(previousDayKey("2026-03-09")).toBe("2026-03-08");
    const keys = lastNDays("2026-03-10", 4);
    expect(keys).toEqual([
      "2026-03-07",
      "2026-03-08",
      "2026-03-09",
      "2026-03-10",
    ]);
    const mar8NY = dayKey(new Date("2026-03-08T12:00:00Z"), "America/New_York");
    expect(mar8NY).toBe("2026-03-08");
  });

  it("lastNDays crosses month and year boundaries", () => {
    expect(lastNDays("2026-01-02", 4)).toEqual([
      "2025-12-30",
      "2025-12-31",
      "2026-01-01",
      "2026-01-02",
    ]);
  });
});
