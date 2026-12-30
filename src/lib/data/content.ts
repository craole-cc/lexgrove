import type { Cefr, Deck, WordEntry } from "../types";
import { slugify } from "../utils";
import { PHRASAL_ROWS } from "./phrasal-data";
import { VOCAB_ROWS } from "./vocab-data";
import { IDIOM_ROWS } from "./idioms-data";
import { EXTRA_TRANSLATIONS } from "./extra-translations";

export const LANGUAGES = [
  { code: "es", label: "Spanish" },
  { code: "pt", label: "Portuguese" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "ar", label: "Arabic" },
  { code: "zh", label: "Chinese (Simplified)" },
  { code: "ja", label: "Japanese" },
  { code: "ru", label: "Russian" },
] as const;

function uniqueId(base: string, seen: Map<string, number>): string {
  const n = (seen.get(base) ?? 0) + 1;
  seen.set(base, n);
  return n === 1 ? base : `${base}-${n}`;
}

function collocationsFor(pos: string, headword: string): string[] {
  if (pos === "adjective")
    return [`very ${headword}`, `really ${headword}`, `quite ${headword}`];
  if (pos === "verb")
    return [`really ${headword}`, `often ${headword}`, `need to ${headword}`];
  if (pos === "phrasal verb")
    return [`really ${headword}`, `often ${headword}`, `try to ${headword}`];
  if (pos === "noun")
    return [
      `a lot of ${headword}`,
      `good ${headword}`,
      `really need ${headword}`,
    ];
  return [headword];
}

function buildPhrasal(): WordEntry[] {
  const seen = new Map<string, number>();
  return PHRASAL_ROWS.map((r) => {
    const [
      headword,
      cefr,
      topic,
      separable,
      transitive,
      register,
      definition,
      ex1,
      ex2,
      es,
      fr,
      de,
      pt,
    ] = r;
    const base = slugify(headword);
    return {
      id: uniqueId(base, seen),
      headword,
      type: "phrasal" as const,
      pos: "phrasal verb",
      definition,
      cefr: cefr as Cefr,
      topic,
      isPhrasal: true,
      separable: separable === "separable",
      transitive: transitive as WordEntry["transitive"],
      register: register as WordEntry["register"],
      examples: [ex1, ex2],
      collocations: collocationsFor("phrasal verb", headword),
      usageNote:
        separable === "separable"
          ? `Separable phrasal verb (${transitive}). With a pronoun, put it between the verb and particle: “${headword.split(" ")[0]} it ${headword.split(" ").slice(1).join(" ")}”. Register: ${register}.`
          : `Inseparable phrasal verb (${transitive}). Keep the verb and particle together, even with a pronoun: the object goes after the whole phrase. Register: ${register}.`,
      synonyms: [],
      published: true,
      translations: { es, fr, de, pt, ...(EXTRA_TRANSLATIONS[headword] ?? {}) },
    };
  });
}

function buildVocab(): WordEntry[] {
  const seen = new Map<string, number>();
  return VOCAB_ROWS.map((r) => {
    const [
      headword,
      ipa,
      pos,
      cefr,
      topic,
      definition,
      ex1,
      ex2,
      es,
      fr,
      de,
      pt,
    ] = r;
    const base = slugify(headword);
    return {
      id: uniqueId(base, seen),
      headword,
      type: "vocab" as const,
      ipa,
      pos,
      definition,
      cefr: cefr as Cefr,
      topic,
      isPhrasal: false,
      examples: [ex1, ex2],
      collocations: collocationsFor(pos, headword),
      usageNote: `Common ${pos} at ${cefr.toUpperCase()} level. Try it in your own sentence today to make it stick.`,
      synonyms: [],
      published: true,
      translations: { es, fr, de, pt, ...(EXTRA_TRANSLATIONS[headword] ?? {}) },
    };
  });
}

function buildIdioms(): WordEntry[] {
  const seen = new Map<string, number>();
  return IDIOM_ROWS.map((r) => {
    const [
      headword,
      cefr,
      topic,
      definition,
      origin,
      ex1,
      ex2,
      es,
      fr,
      de,
      pt,
    ] = r;
    const base = slugify(headword);
    return {
      id: uniqueId(base, seen),
      headword,
      type: "idiom" as const,
      pos: "idiom",
      definition,
      cefr: cefr as Cefr,
      topic,
      isPhrasal: false,
      examples: [ex1, ex2],
      collocations: [
        `use “${headword}” in conversation`,
        `really means: ${definition.split(";")[0]}`,
      ],
      usageNote: `Idiom — the meaning is figurative, not literal. Use it in informal spoken English unless your teacher says otherwise.`,
      synonyms: [],
      origin,
      published: true,
      translations: { es, fr, de, pt },
    };
  });
}

export const ALL_WORDS: WordEntry[] = [
  ...buildPhrasal(),
  ...buildVocab(),
  ...buildIdioms(),
];

/** Related phrasal verbs share the same base verb. */
export const RELATED: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const w of ALL_WORDS) {
    if (w.type !== "phrasal") continue;
    const verb = w.headword.split(" ")[0];
    map[w.id] = ALL_WORDS.filter(
      (o) =>
        o.type === "phrasal" &&
        o.id !== w.id &&
        o.headword.split(" ")[0] === verb,
    )
      .slice(0, 6)
      .map((o) => o.id);
  }
  return map;
})();

export function wordById(id: string): WordEntry | undefined {
  return ALL_WORDS.find((w) => w.id === id);
}

function deck(
  id: string,
  name: string,
  description: string,
  category: string,
  icon: string,
  filter: (w: WordEntry) => boolean,
  cefr?: Cefr | "all",
  goal?: string,
): Deck {
  return {
    id,
    name,
    description,
    category,
    icon,
    cefr,
    goal,
    wordIds: ALL_WORDS.filter(filter).map((w) => w.id),
  };
}

export const DECKS: Deck[] = [
  deck(
    "everyday-phrasal-a1a2",
    "Essential Everyday Phrasal Verbs",
    "The particles you will hear every day: get up, look after, find out.",
    "Phrasal verbs",
    "Sparkles",
    (w) => w.type === "phrasal" && (w.cefr === "A1" || w.cefr === "A2"),
    "A2",
  ),
  deck(
    "phrasal-b1b2",
    "Phrasal Verbs for Real Life B1–B2",
    "Put off, come up with, get through — the verbs behind natural English.",
    "Phrasal verbs",
    "Zap",
    (w) => w.type === "phrasal" && (w.cefr === "B1" || w.cefr === "B2"),
    "B2",
  ),
  deck(
    "phrasal-c1",
    "Advanced Phrasal Verbs C1",
    "Formal, precise phrasal verbs for exams and professional writing.",
    "Phrasal verbs",
    "GraduationCap",
    (w) => w.type === "phrasal" && w.cefr === "C1",
    "C1",
  ),
  deck(
    "business",
    "Business English",
    "Meetings, deadlines and polite workplace phrases that sound professional.",
    "Business English",
    "Briefcase",
    (w) =>
      ["business", "work", "jobs", "money", "meetings"].includes(w.topic) ||
      w.topic === "professional",
    "B1",
    "work",
  ),
  deck(
    "travel",
    "Travel English",
    "Airport, hotel and directions language for confident trips.",
    "Travel",
    "Plane",
    (w) => ["travel", "transport", "places"].includes(w.topic),
    "A2",
    "travel",
  ),
  deck(
    "academic",
    "Academic Words",
    "Signposting, linking and the vocabulary of essays and exams.",
    "Academic words",
    "BookOpen",
    (w) =>
      w.cefr === "C1" || ["academic", "linking", "thinking"].includes(w.topic),
    "C1",
    "exam",
  ),
  deck(
    "idioms-conversation",
    "Idioms for Conversation",
    "Sound natural with 50+ expressions native speakers actually use.",
    "Idioms",
    "MessageCircle",
    (w) => w.type === "idiom",
    "B2",
  ),
  deck(
    "daily-life",
    "Everyday Collocations & Daily Life",
    "Routines, home and food words you will use from day one.",
    "Everyday collocations",
    "Home",
    (w) =>
      [
        "daily life",
        "home",
        "daily routine",
        "food & drink",
        "family",
      ].includes(w.topic) || w.cefr === "A1",
    "A1",
    "general",
  ),
  deck(
    "ielts-boost",
    "IELTS & Exam Boost",
    "Higher-level vocabulary and phrasal verbs examiners reward.",
    "Academic words",
    "Target",
    (w) => w.cefr === "B2" || w.cefr === "C1",
    "B2",
    "exam",
  ),
];

export const CONTENT_COUNTS = {
  phrasal: ALL_WORDS.filter((w) => w.type === "phrasal").length,
  vocab: ALL_WORDS.filter((w) => w.type === "vocab").length,
  idioms: ALL_WORDS.filter((w) => w.type === "idiom").length,
  total: ALL_WORDS.length,
};

export function particlesFor(headword: string): string[] {
  const parts = headword.split(" ");
  const particle = parts[parts.length - 1];
  const pool = [
    "up",
    "down",
    "off",
    "on",
    "out",
    "in",
    "after",
    "for",
    "with",
    "into",
    "over",
    "away",
    "back",
    "through",
    "around",
  ];
  return [particle, ...pool.filter((p) => p !== particle).slice(0, 3)];
}

export function verbAndParticle(headword: string): {
  verb: string;
  particle: string;
  rest: string[];
} {
  const parts = headword.split(" ");
  return {
    verb: parts[0],
    particle: parts[parts.length - 1],
    rest: parts.slice(1, -1),
  };
}
