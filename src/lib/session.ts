import type { CardType, UserWordState, WordEntry } from "./types";
import { hashString, seededShuffle } from "./answers";

export interface StudyCard {
  wordId: string;
  type: CardType;
  seed: number;
  requeued?: boolean;
}

export function sessionSizeForMinutes(minutes: number): number {
  if (minutes <= 5) return 12;
  if (minutes <= 10) return 22;
  return 40;
}

/** Pick due words first, then new words near the learner's level. Deterministic given the same inputs. */
export function buildSessionWords(
  words: WordEntry[],
  states: Record<string, UserWordState>,
  profileLevel: string,
  size: number,
  poolIds?: string[],
): WordEntry[] {
  const pool = poolIds?.length
    ? words.filter((w) => poolIds.includes(w.id))
    : words;
  const now = Date.now();
  const levelRank: Record<string, number> = {
    A1: 0,
    A2: 1,
    B1: 2,
    B2: 3,
    C1: 4,
  };
  const myLevel = levelRank[profileLevel] ?? 1;
  const due = pool.filter(
    (w) => states[w.id] && new Date(states[w.id].dueAt).getTime() <= now,
  );
  due.sort(
    (a, b) =>
      new Date(states[a.id].dueAt).getTime() -
      new Date(states[b.id].dueAt).getTime(),
  );
  const fresh = pool.filter((w) => !states[w.id]);
  fresh.sort((a, b) => {
    const da = Math.abs(levelRank[a.cefr] - myLevel);
    const db = Math.abs(levelRank[b.cefr] - myLevel);
    if (da !== db) return da - db;
    return hashString(a.id) - hashString(b.id);
  });
  const learning = pool.filter(
    (w) =>
      states[w.id] &&
      new Date(states[w.id].dueAt).getTime() > now &&
      states[w.id].state !== "review",
  );
  const ordered = [...due, ...learning, ...fresh];
  // Dedupe while preserving order
  const seen = new Set<string>();
  const out: WordEntry[] = [];
  for (const w of ordered) {
    if (seen.has(w.id)) continue;
    seen.add(w.id);
    out.push(w);
    if (out.length >= size) break;
  }
  return out;
}

export function cardTypeFor(word: WordEntry, index: number): CardType {
  const pattern: CardType[] = ["flip", "match", "listen", "builder", "fill"];
  let type = pattern[(index + (hashString(word.id) % 5)) % 5];
  if (type === "fill" && word.type !== "phrasal") type = "match";
  if (type === "fill" && !blankOutExample(word)) type = "match";
  if (type === "builder") {
    const ex = shortestExample(word);
    if (ex.split(/\s+/).length < 3) type = "flip";
  }
  if (type === "listen" && word.headword.split(" ").length > 3) type = "flip";
  return type;
}

export function buildCards(words: WordEntry[]): StudyCard[] {
  return words.map((w, i) => ({
    wordId: w.id,
    type: cardTypeFor(w, i),
    seed: hashString(w.id) + i * 7919,
  }));
}

export function shortestExample(word: WordEntry): string {
  return (
    [...word.examples].sort((a, b) => a.length - b.length)[0] ?? word.headword
  );
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Replace the phrasal verb in its example with a blank. Returns null if we cannot do it cleanly. */
export function blankOutExample(word: WordEntry): string | null {
  if (word.type !== "phrasal") return null;
  const parts = word.headword.split(" ");
  const verb = parts[0];
  const particle = parts[parts.length - 1];
  const middle = parts.slice(1, -1).join("\\s+");
  const candidates = [
    middle
      ? new RegExp(
          `\\b${escapeRegExp(verb)}\\s+${middle}\\s+${escapeRegExp(particle)}\\b`,
          "i",
        )
      : new RegExp(
          `\\b${escapeRegExp(verb)}\\s+${escapeRegExp(particle)}\\b`,
          "i",
        ),
    new RegExp(
      `\\b${escapeRegExp(verb)}\\s+(it|him|her|them|me|us|you)\\s+${escapeRegExp(particle)}\\b`,
      "i",
    ),
    // verb + object words + particle for separable examples like "put your coat on"
    word.separable
      ? new RegExp(
          `\\b${escapeRegExp(verb)}\\s+([a-z']+(?:\\s+[a-z']+){0,3}?)\\s+${escapeRegExp(particle)}\\b`,
          "i",
        )
      : null,
  ].filter(Boolean) as RegExp[];
  for (const ex of word.examples) {
    for (const re of candidates) {
      if (re.test(ex)) {
        const replaced = ex.replace(re, (m) => {
          // Preserve an object in the separable pattern: "put your coat ___"
          const inner = m.split(/\s+/);
          if (inner.length > 2 && middle === "") {
            const particleWord = inner[inner.length - 1];
            void particleWord;
            const obj = inner.slice(0, -1).join(" ");
            // Only keep the object if it is not a pronoun (pronoun pattern handled the same way is fine too)
            return `${obj} ___`;
          }
          return "___";
        });
        return replaced;
      }
    }
  }
  return null;
}

export function distractorDefinitions(
  word: WordEntry,
  pool: WordEntry[],
  count = 3,
): string[] {
  const sameType = pool.filter(
    (w) =>
      w.id !== word.id &&
      w.type === word.type &&
      w.definition !== word.definition,
  );
  const other = pool.filter(
    (w) =>
      w.id !== word.id &&
      w.type !== word.type &&
      w.definition !== word.definition,
  );
  const shuffledSame = seededShuffle(sameType, hashString(word.id) + 13);
  const shuffledOther = seededShuffle(other, hashString(word.id) + 29);
  const picks = [...shuffledSame, ...shuffledOther]
    .slice(0, count)
    .map((w) => w.definition);
  return seededShuffle([word.definition, ...picks], hashString(word.id) + 7);
}

export function builderShuffle(sentence: string, seed: number): string[] {
  const words = sentence.replace(/[“”"]/g, "").split(/\s+/).filter(Boolean);
  let shuffled = seededShuffle(words, seed);
  if (words.length > 2 && shuffled.join(" ") === words.join(" ")) {
    shuffled = seededShuffle(words, seed + 101);
  }
  return shuffled;
}

export function formatInterval(days: number): string {
  if (days <= 0) return "<10m";
  if (days < 1) return `${Math.round(days * 24 * 60)}m`;
  if (days < 2) return "1d";
  if (days < 30) return `${Math.round(days)}d`;
  return `${Math.round(days * 10) / 10}d`;
}
