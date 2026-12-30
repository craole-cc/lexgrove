import { describe, expect, it } from "vitest";
import {
  normalizeAnswer,
  answersMatch,
  isClose,
  editDistance,
  seededShuffle,
  expandContractions,
} from "@/lib/answers";

describe("answer checking tolerance", () => {
  it("ignores case, extra spaces and trailing punctuation", () => {
    expect(answersMatch("Look after", "  look   AFTER. ")).toBe(true);
    expect(answersMatch("put off", "Put off!")).toBe(true);
  });

  it("accepts contractions both ways", () => {
    expect(expandContractions(normalizeAnswer("I don't know"))).toContain(
      "do not",
    );
    expect(answersMatch("I do not know", "I dont know")).toBe(true);
  });

  it("rejects genuinely different answers", () => {
    expect(answersMatch("get up", "give up")).toBe(false);
    expect(answersMatch("break down", "")).toBe(false);
  });

  it("normalises curly apostrophes", () => {
    expect(normalizeAnswer("don’t")).toBe("don't");
  });

  it("edit distance and closeness for spelling hints", () => {
    expect(editDistance("abandon", "abandone")).toBeLessThanOrEqual(2);
    expect(isClose("abandon", "abandonn")).toBe(true);
    expect(isClose("abandon", "completely different phrase")).toBe(false);
    expect(isClose("abandon", "")).toBe(false);
  });

  it("seeded shuffle is deterministic and preserves elements", () => {
    const a = seededShuffle([1, 2, 3, 4, 5, 6], 42);
    const b = seededShuffle([1, 2, 3, 4, 5, 6], 42);
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
