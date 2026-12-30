/** Answer normalisation + checking. Tolerant of case, spacing, punctuation and common contractions. */
export function normalizeAnswer(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”"]/g, '"')
    .replace(/[.,!?;:]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const CONTRACTIONS: Record<string, string> = {
  dont: "do not",
  dontt: "do not",
  cant: "cannot",
  cantt: "cannot",
  wont: "will not",
  didnt: "did not",
  doesnt: "does not",
  isnt: "is not",
  arent: "are not",
  havent: "have not",
  im: "i am",
  ive: "i have",
  ill: "i will",
};

export function expandContractions(normalized: string): string {
  return normalized
    .split(" ")
    .map((w) => CONTRACTIONS[w.replace(/'/g, "")] ?? w)
    .join(" ");
}

export function answersMatch(expected: string, given: string): boolean {
  const e = expandContractions(normalizeAnswer(expected));
  const g = expandContractions(normalizeAnswer(given));
  if (e === g) return true;
  // Accept possessive/particle order tolerance for phrasal verbs is handled by callers.
  return false;
}

/** Levenshtein distance — used for "close, check spelling" feedback on listen-and-type. */
export function editDistance(a: string, b: string): number {
  const aa = normalizeAnswer(a);
  const bb = normalizeAnswer(b);
  const m = aa.length,
    n = bb.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let cur = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (aa[i - 1] === bb[j - 1] ? 0 : 1),
      );
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}

export function isClose(expected: string, given: string): boolean {
  if (!given.trim()) return false;
  const d = editDistance(expected, given);
  return d <= Math.max(1, Math.floor(normalizeAnswer(expected).length / 6));
}

/** Deterministic shuffle (seeded) — stable across renders for builder/match cards. */
export function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const out = [...arr];
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}
