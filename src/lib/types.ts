export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1";
export type WordType = "phrasal" | "vocab" | "idiom";
export type CardType = "flip" | "fill" | "match" | "listen" | "builder";
export type Rating = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy
export type SrsState = "new" | "learning" | "review" | "relearning";

export interface WordEntry {
  id: string;
  headword: string;
  type: WordType;
  ipa?: string;
  pos: string;
  definition: string;
  cefr: Cefr;
  topic: string;
  isPhrasal: boolean;
  separable?: boolean;
  transitive?: "transitive" | "intransitive" | "both";
  register?: "informal" | "formal" | "neutral";
  examples: string[];
  collocations: string[];
  usageNote: string;
  synonyms: string[];
  related?: string[];
  origin?: string;
  published: boolean;
  translations: Partial<Record<string, string>>;
}

export interface Deck {
  id: string;
  name: string;
  description: string;
  category: string;
  cefr?: Cefr | "all";
  goal?: string;
  wordIds: string[];
  icon: string;
}

export interface UserWordState {
  wordId: string;
  stability: number;
  difficulty: number; // 1..10
  dueAt: string; // ISO
  state: SrsState;
  reps: number;
  lapses: number;
  lastReview: string | null;
  intervalDays: number;
}

export interface ReviewLog {
  wordId: string;
  rating: Rating;
  reviewedAt: string;
  durationMs: number;
  mode: string;
  correct: boolean;
}

export interface StudySessionRecord {
  id: string;
  startedAt: string;
  endedAt: string;
  cardsReviewed: number;
  correct: number;
  accuracy: number;
  durationMs: number;
}

export interface Profile {
  name: string;
  email: string;
  role: "user" | "admin";
  goal: "exam" | "work" | "travel" | "general";
  nativeLanguage: string;
  level: Cefr;
  dailyMinutes: 5 | 10 | 20;
  onboarded: boolean;
  placementDone: boolean;
  lastStudyDay: string | null; // yyyy-mm-dd in profile timezone
  timezone: string;
}

export interface Settings {
  theme: "light" | "dark" | "system";
  accent: string; // hex used as --primary
  accentName: string;
  voiceRate: number; // 0.6..1.4
  voicePitch: number;
  reminderTime: string; // HH:mm
  reminderEnabled: boolean;
  useSystemVoice: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (ctx: AchievementCtx) => boolean;
}
export interface AchievementCtx {
  totalReviewed: number;
  uniqueWords: number;
  streak: number;
  mastered: number;
  sessions: number;
  bestSpeed: number;
  perfectRounds: number;
  dailyChallenges: number;
}

export interface ChallengeResult {
  date: string; // yyyy-mm-dd UTC
  score: number;
  total: number;
  wordIds: string[];
  completedAt: string;
}

export interface StoredState {
  version: number;
  profile: Profile | null;
  settings: Settings;
  wordStates: Record<string, UserWordState>;
  reviews: ReviewLog[];
  sessions: StudySessionRecord[];
  myDeck: string[];
  knownWords: string[];
  unlockedAchievements: Record<string, string>;
  speedBest: number;
  dailyResults: ChallengeResult[];
  customWords: WordEntry[];
  customDecks: Deck[];
  deletedWords: string[];
  contactMessages: {
    name: string;
    email: string;
    message: string;
    at: string;
  }[];
  aiUsage: number;
}
