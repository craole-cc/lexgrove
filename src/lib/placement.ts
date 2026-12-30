import type { Cefr } from "./types";

export interface PlacementQuestion {
  id: string;
  level: Cefr;
  skill: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
}

export const PLACEMENT: PlacementQuestion[] = [
  {
    id: "q1",
    level: "A1",
    skill: "Grammar",
    prompt: "She ___ to school by bus every day.",
    options: ["go", "goes", "going", "gone"],
    answer: 1,
    explanation:
      "With “she” in the present simple, we add -s: she goes. This pattern is A1 grammar.",
  },
  {
    id: "q2",
    level: "A1",
    skill: "Vocabulary",
    prompt: "What does “tired” mean?",
    options: ["hungry", "needing rest", "angry", "ready"],
    answer: 1,
    explanation:
      "“Tired” means you need sleep or rest. Everyday adjectives like this are A1 core vocabulary.",
  },
  {
    id: "q3",
    level: "A2",
    skill: "Grammar",
    prompt: "I have lived here ___ 2020.",
    options: ["for", "since", "from", "at"],
    answer: 1,
    explanation:
      "We use “since + a starting point in time” (since 2020) with the present perfect. “For” is used with a duration (for five years).",
  },
  {
    id: "q4",
    level: "A2",
    skill: "Phrasal verbs",
    prompt: "Please put ___ your coat, it is cold outside.",
    options: ["off", "up", "on", "down"],
    answer: 2,
    explanation:
      "“Put on” means to dress yourself in clothes. It is separable: put your coat on / put it on.",
  },
  {
    id: "q5",
    level: "B1",
    skill: "Grammar",
    prompt: "If it rains tomorrow, we ___ at home.",
    options: ["would stay", "stay yesterday", "will stay", "stayed"],
    answer: 2,
    explanation:
      "Real future condition: If + present simple, will + verb. First conditional is core B1.",
  },
  {
    id: "q6",
    level: "B1",
    skill: "Vocabulary",
    prompt:
      "Which word is closest in meaning to “difficult to understand”? (vocabulary)",
    options: ["simple", "ancient", "brief", "complex"],
    answer: 3,
    explanation:
      "“Complex” means made of many parts and hard to understand fully — common B2 word, taught from B1.",
  },
  {
    id: "q7",
    level: "B2",
    skill: "Grammar",
    prompt: "The report ___ by the team yesterday.",
    options: ["wrote", "was written", "has writing", "writing"],
    answer: 1,
    explanation:
      "The report receives the action, so we need the passive: was written. Passive forms are a B2 milestone.",
  },
  {
    id: "q8",
    level: "B2",
    skill: "Phrasal verbs",
    prompt: "We had to put ___ the meeting until Friday.",
    options: ["off", "on", "up with", "down"],
    answer: 0,
    explanation:
      "“Put off” means to postpone. Note the pronoun rule: put it off, not put off it.",
  },
  {
    id: "q9",
    level: "C1",
    skill: "Linking words",
    prompt: "___ the rain, the outdoor concert continued.",
    options: ["Although", "Despite", "Because", "Unless"],
    answer: 1,
    explanation:
      "“Despite” is followed by a noun phrase (despite the rain). “Although” needs a clause. This contrast is typical C1 writing.",
  },
  {
    id: "q10",
    level: "C1",
    skill: "Vocabulary",
    prompt: "His argument was not ___: he kept changing his position.",
    options: ["consistent", "accurate in time", "essential", "adequate"],
    answer: 0,
    explanation:
      "“Consistent” means always behaving in the same way without contradiction — advanced academic vocabulary.",
  },
];

const POINTS: Record<Cefr, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5 };

export function estimateLevel(answers: number[]): {
  level: Cefr;
  ratio: number;
  correctBySkill: Record<string, { right: number; total: number }>;
} {
  let earned = 0;
  let possible = 0;
  const bySkill: Record<string, { right: number; total: number }> = {};
  PLACEMENT.forEach((q, i) => {
    possible += POINTS[q.level];
    const ok = answers[i] === q.answer;
    if (ok) earned += POINTS[q.level];
    bySkill[q.skill] ??= { right: 0, total: 0 };
    bySkill[q.skill].total += 1;
    if (ok) bySkill[q.skill].right += 1;
  });
  const ratio = possible ? earned / possible : 0;
  const level: Cefr =
    ratio < 0.18
      ? "A1"
      : ratio < 0.38
        ? "A2"
        : ratio < 0.6
          ? "B1"
          : ratio < 0.82
            ? "B2"
            : "C1";
  return { level, ratio, correctBySkill: bySkill };
}

export const LEVEL_INFO: Record<Cefr, string> = {
  A1: "Beginner: you can handle everyday expressions and very simple sentences, introduce yourself, and ask basic questions.",
  A2: "Elementary: you can manage simple, routine tasks and communicate about familiar topics like family, shopping and local geography.",
  B1: "Intermediate: you can deal with most travel situations, describe experiences and opinions, and understand the main points of clear speech.",
  B2: "Upper-intermediate: you can interact fluently with native speakers, argue a viewpoint, and understand complex text on concrete and abstract topics.",
  C1: "Advanced: you can express ideas fluently without searching for words, use language flexibly for social and professional purposes, and produce well-structured detailed text.",
};
