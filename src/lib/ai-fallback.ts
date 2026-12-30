import type { WordEntry } from "./types";
import { editDistance, normalizeAnswer } from "./answers";

const UNCOUNTABLE = new Set([
  "advice",
  "information",
  "knowledge",
  "music",
  "health",
  "education",
  "energy",
  "money",
  "water",
  "food",
  "progress",
  "practice",
  "stress",
  "pressure",
  "confidence",
  "research",
  "traffic",
  "equipment",
]);

const COMMON = new Set(
  "the a an and or but if then else when while today tomorrow yesterday morning evening night day week month year time people person man woman child children friend family school work study learn english language word words sentence practice daily every good better best more most very really quite often always never sometimes usually please thank you hello yes no not is are was were be been have has had do does did will would can could should may might must i you he she it we they me him her us them my your his its our their this that these those here there where what who how why because so than too also just like want need try make take get go come see know think feel look use find give tell become leave put mean keep let begin seem help talk turn start show hear play run move live believe bring happen write sit stand lose pay meet include continue set learn change lead understand watch follow stop create speak read allow add spend grow open walk win teach offer remember love consider appear wait serve die send expect build stay fall cut reach kill remain suggest raise pass sell require report decide pull".split(
    " ",
  ),
);

function articleFor(word: string): string {
  if (UNCOUNTABLE.has(word.toLowerCase())) return "";
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

export function fallbackExplain(word: WordEntry, level: string): string {
  const tip =
    word.type === "phrasal"
      ? word.separable
        ? `Because it is separable, you can put a pronoun in the middle: “${word.headword.split(" ")[0]} it ${word.headword.split(" ").slice(1).join(" ")}”.`
        : `Because it is inseparable, keep the words together and put the object after the whole phrase.`
      : word.type === "idiom"
        ? `Learn it as a whole chunk — the meaning is figurative, not literal.`
        : `Say it in a sentence of your own today; personal sentences are remembered best.`;
  return `“${word.headword}” (${word.pos}, ${word.cefr}) means: ${word.definition}. At ${level}, remember it like this: “${word.examples[0] ?? ""}” ${tip} Natural English tip: ${word.usageNote}`;
}

export function fallbackSentence(word: WordEntry, level: string): string {
  if (word.type === "idiom")
    return word.examples[0] ?? `We talked about it ${word.headword} yesterday.`;
  if (word.type === "phrasal") {
    const parts = word.headword.split(" ");
    if (word.transitive === "intransitive" && !word.separable) {
      return level === "A1" || level === "A2"
        ? `I will ${word.headword} later today.`
        : `After lunch, we decided to ${word.headword} before the rain returned.`;
    }
    if (word.separable && parts.length >= 2) {
      const rebuilt = `${parts[0]} it ${parts.slice(1).join(" ")}`;
      return level === "A1" || level === "A2"
        ? `You can ${rebuilt} later if you are busy.`
        : `Given the deadline, she chose to ${rebuilt} rather than rush and make a mistake.`;
    }
    return level === "A1" || level === "A2"
      ? `You can ${word.headword} it later if you are busy.`
      : `Given the deadline, she decided to ${word.headword} it rather than rush and make a mistake.`;
  }
  if (word.pos === "verb" || word.pos === "modal verb")
    return `I want to ${word.headword} more often this week.`;
  if (word.pos === "adjective")
    return `This example is very ${word.headword} for me.`;
  if (word.pos === "adverb")
    return `She spoke ${word.headword} during the lesson.`;
  const art = articleFor(word.headword);
  return `I need ${art ? art + " " : ""}${word.headword} in my daily routine.`;
}

export function fallbackExtraExample(word: WordEntry): string {
  return fallbackSentence(word, "B1");
}

export function fallbackCorrect(
  sentence: string,
  targetPhrase?: string,
): { corrected: string; feedback: string } {
  const notes: string[] = [];
  let corrected = sentence.trim().replace(/\s+/g, " ");
  if (!corrected)
    return {
      corrected,
      feedback: "Write a short sentence using the phrase, then check it here.",
    };
  if (/^\s/.test(sentence))
    notes.push("Nice start — I trimmed extra spaces at the beginning.");
  if (/\s{2,}/.test(sentence))
    notes.push(
      "I tidied double spaces (English normally uses one space between words).",
    );

  const replacements: [RegExp, string, string][] = [
    [/\bi am\b/g, "I am", "In English, “I” is always capitalised."],
    [/\bdont\b/g, "don't", "Use an apostrophe: don’t."],
    [/\bcant\b/g, "can't", "Use an apostrophe: can’t."],
    [/\bwont\b/g, "won't", "Use an apostrophe: won’t."],
    [/\bdidnt\b/g, "didn't", "Use an apostrophe: didn’t."],
    [/\balot\b/g, "a lot", "“A lot” is two words."],
    [/\ba ([aeiouAEIOU])/g, "an $1", "Use “an” before a vowel sound."],
    [/\bAn ([aeiouAEIOU])/g, "an $1", "Use “an” before a vowel sound."],
  ];
  for (const [re, rep, msg] of replacements) {
    if (re.test(corrected)) {
      corrected = corrected.replace(re, rep as string);
      if (!notes.includes(msg)) notes.push(msg);
    }
  }

  // Possible spelling: token not in common set, but close to a common word.
  const tokens = corrected
    .toLowerCase()
    .replace(/[^a-z' ]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const suggestions = new Set<string>();
  for (const tok of tokens) {
    const clean = tok.replace(/'/g, "");
    if (clean.length < 4 || COMMON.has(clean) || suggestions.size >= 2)
      continue;
    let best = "";
    let bestD = 99;
    for (const c of COMMON) {
      if (Math.abs(c.length - clean.length) > 2) continue;
      const d = editDistance(clean, c);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (bestD === 1)
      suggestions.add(`“${tok}” — did you mean “${best}”? Check the spelling.`);
  }
  notes.push(...suggestions);

  if (
    targetPhrase &&
    !normalizeAnswer(corrected).includes(normalizeAnswer(targetPhrase))
  ) {
    notes.push(
      `Try to include the target phrase “${targetPhrase}” — that is what we are practising today.`,
    );
  }
  if (corrected && corrected[0] !== corrected[0].toUpperCase()) {
    corrected = corrected[0].toUpperCase() + corrected.slice(1);
    notes.push("Start sentences with a capital letter.");
  }
  if (corrected && !/[.!?]$/.test(corrected)) {
    corrected += ".";
    notes.push("Add a full stop at the end of your sentence.");
  }
  if (notes.length === 0) {
    notes.push(
      "That sentence looks correct — great work! To make it richer, try adding when or where it happens (for example: yesterday, at work, with friends).",
    );
  } else {
    notes.unshift("Good effort — here is a polished version:");
  }
  return { corrected, feedback: notes.join(" ") };
}
