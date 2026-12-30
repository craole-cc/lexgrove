import type { Rating, SrsState, UserWordState } from "./types";

/**
 * FSRS-inspired scheduler (pure, unit-tested).
 * We implement the core FSRS ideas — stability, difficulty (1–10),
 * retrievability-based intervals and the again/hard/good/easy effects —
 * with the simplified formulae documented in ARCHITECTURE.md. This keeps
 * the module dependency-free and deterministic in tests, while behaving like
 * FSRS for learners: lapses collapse stability, easy ratings grow intervals
 * super-linearly, and hard ratings grow them only slightly.
 */
export const DAY_MS = 86_400_000;
export const MINUTE_MS = 60_000;

export function newWordState(wordId: string, now = new Date()): UserWordState {
  return {
    wordId,
    stability: 0,
    difficulty: 5,
    dueAt: now.toISOString(),
    state: "new",
    reps: 0,
    lapses: 0,
    lastReview: null,
    intervalDays: 0,
  };
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/** Retrievability after `elapsedDays` given stability S: R = (1 + FACTOR*t/S)^-DECAY */
export function retrievability(stability: number, elapsedDays: number): number {
  if (stability <= 0) return 0;
  return Math.pow(1 + (19 / 81) * (elapsedDays / stability), -0.5);
}

/** Interval (days) to reach 90% retrievability for stability S. */
export function intervalForStability(stability: number): number {
  if (stability <= 0) return 0;
  return (stability / (19 / 81)) * (Math.pow(0.9, -1 / 0.5) - 1);
}

export function schedule(
  prev: UserWordState,
  rating: Rating,
  now = new Date(),
): UserWordState {
  const elapsedDays = prev.lastReview
    ? Math.max(
        0,
        (now.getTime() - new Date(prev.lastReview).getTime()) / DAY_MS,
      )
    : 0;
  const isNew = prev.state === "new" || prev.reps === 0;
  let { stability, difficulty } = prev;
  let state: SrsState = prev.state;
  let lapses = prev.lapses;
  let due: Date;

  // Difficulty drifts toward the rating: Again +2, Hard +1, Good 0, Easy -1 (clamped 1..10)
  const delta = rating === 1 ? 2 : rating === 2 ? 1 : rating === 4 ? -1 : 0;
  difficulty = clamp(difficulty + delta, 1, 10);

  if (rating === 1) {
    // Again: relearn in 10 minutes (learning) — stability collapses, harder after lapse.
    stability = isNew ? 0.4 : Math.max(0.5, stability * 0.35);
    if (!isNew) lapses += 1;
    state = isNew ? "learning" : "relearning";
    due = new Date(now.getTime() + 10 * MINUTE_MS);
  } else if (isNew || state === "learning" || state === "relearning") {
    // First successful recall: graduation steps.
    const base = rating === 2 ? 1.2 : rating === 3 ? 2.5 : 5;
    stability = Math.max(
      stability,
      base * (rating === 2 ? 0.8 : rating === 4 ? 1.3 : 1),
    );
    state = "review";
    due = new Date(now.getTime() + stability * DAY_MS);
  } else {
    // Review state, FSRS-style growth: S' = S * (1 + e * (11-D) * S^-0.2 * (r_easy/r_hard adjustment))
    const r = retrievability(stability, elapsedDays);
    const hardPenalty = rating === 2 ? 0.35 : rating === 4 ? 1.6 : 1;
    const difficultyFactor = (11 - difficulty) / 6; // harder cards grow slower
    const growth =
      1 + 1.8 * Math.max(0, 1 - r + 0.12) * difficultyFactor * hardPenalty;
    stability = clamp(stability * growth, 0.5, 3650);
    if (rating === 2) stability = Math.max(1, stability * 0.75); // hard: gentler growth
    due = new Date(
      now.getTime() + Math.max(1, intervalForStability(stability)) * DAY_MS,
    );
  }

  const intervalDays = Math.max(0, (due.getTime() - now.getTime()) / DAY_MS);
  return {
    ...prev,
    stability: round3(stability),
    difficulty: round3(difficulty),
    dueAt: due.toISOString(),
    state,
    reps: prev.reps + 1,
    lapses,
    lastReview: now.toISOString(),
    intervalDays: round3(intervalDays),
  };
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}

export function isDue(s: UserWordState, now = new Date()): boolean {
  return new Date(s.dueAt).getTime() <= now.getTime();
}

export function masteryBand(
  s: UserWordState | undefined,
): "new" | "learning" | "review" | "mastered" {
  if (!s || s.state === "new") return "new";
  if (s.state === "learning" || s.state === "relearning" || s.reps < 3)
    return "learning";
  if (s.stability >= 21 && s.reps >= 5) return "mastered";
  return "review";
}

/** Map a practice answer to a 1–4 rating. */
export function ratingForCorrect(correct: boolean, slow: boolean): Rating {
  if (!correct) return 1;
  return slow ? 2 : 3;
}
