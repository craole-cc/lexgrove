import type {
	Cefr,
	Collection,
	WordEntry,
	WordType,
} from "../content/generated/types";

// Content types are generated from the assets/content schemas
// (src/content/generated/types.ts) and re-exported here during the
// layer-separation transition, so app code keeps importing types from
// @/lib/types. Phase 3 removes this shim.
export type { Cefr, WordEntry, WordType };

/** Pre-rename name for Collection; removed in Phase 3. */
export type Deck = Collection;
export type CardType = "flip" | "fill" | "match" | "listen" | "builder";
export type Rating = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy
export type SrsState = "new" | "learning" | "review" | "relearning";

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
