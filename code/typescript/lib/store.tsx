"use client";

import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { ALL_WORDS, COLLECTIONS } from "@/typescript/generated/content";
import {
	GROVE_ACCENT,
	applyAccent,
	applyThemeMode,
} from "@/typescript/lib/styles/theme";
import { ACHIEVEMENTS, newlyUnlocked } from "./achievements";
import { newWordState, schedule } from "./srs";
import {
	STORAGE_KEY as KEY,
	migrateLegacyCookies,
	migrateLegacyStorage,
	SESSION_COOKIE,
} from "./storage";
import { calculateStreak, dayKey } from "./streak";
import type {
	Profile,
	Rating,
	ReviewLog,
	Settings,
	StoredState,
	StudySessionRecord,
	UserWordState,
} from "./types";
import type {
	Collection,
	WordEntry,
} from "@/typescript/generated/content/types";

export const DEFAULT_SETTINGS: Settings = {
	theme: "system",
	accent: GROVE_ACCENT,
	accentName: "Grove Green",
	voiceRate: 0.92,
	voicePitch: 1,
	reminderTime: "08:00",
	reminderEnabled: true,
	useSystemVoice: true,
};

function defaultState(): StoredState {
	return {
		version: 1,
		profile: null,
		settings: { ...DEFAULT_SETTINGS },
		wordStates: {},
		reviews: [],
		sessions: [],
		myCollection: [],
		knownWords: [],
		unlockedAchievements: {},
		speedBest: 0,
		dailyResults: [],
		customWords: [],
		customCollections: [],
		deletedWords: [],
		contactMessages: [],
		aiUsage: 0,
	};
}

function load(): StoredState {
	if (typeof window === "undefined") return defaultState();
	try {
		migrateLegacyStorage(localStorage);
		const raw = localStorage.getItem(KEY);
		if (!raw) return defaultState();
		const parsed = JSON.parse(raw) as StoredState & {
			myDeck?: string[];
			customDecks?: Collection[];
		};
		return {
			...defaultState(),
			...parsed,
			myCollection: parsed.myCollection ?? parsed.myDeck ?? [],
			customCollections: parsed.customCollections ?? parsed.customDecks ?? [],
			settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
		};
	} catch {
		return defaultState();
	}
}

interface StoreApi {
	state: StoredState;
	hydrated: boolean;
	profile: Profile | null;
	signInDemo: (name: string, email: string, role?: "user" | "admin") => void;
	signOut: () => void;
	updateProfile: (patch: Partial<Profile>) => void;
	updateSettings: (patch: Partial<Settings>) => void;
	recordReview: (
		wordId: string,
		rating: Rating,
		correct: boolean,
		durationMs: number,
		mode: string,
	) => UserWordState;
	completeSession: (rec: Omit<StudySessionRecord, "id">) => void;
	toggleMyCollection: (wordId: string) => void;
	markKnown: (wordId: string) => void;
	resetProgress: () => void;
	deleteAccountData: () => void;
	setSpeedBest: (score: number) => void;
	recordDailyResult: (
		date: string,
		score: number,
		total: number,
		wordIds: string[],
	) => void;
	addCustomWord: (w: WordEntry) => void;
	updateCustomWord: (w: WordEntry) => void;
	deleteWord: (id: string) => void;
	addCustomCollection: (d: Collection) => void;
	addContactMessage: (m: StoredState["contactMessages"][number]) => void;
	incrementAiUsage: () => void;
	streak: number;
	studyDays: string[];
	dueCount: (allWordIds: string[]) => number;
	achievementCtx: () => ReturnType<typeof buildCtx>;
}

function buildCtx(state: StoredState, streak: number) {
	const unique = new Set(state.reviews.map((r) => r.wordId)).size;
	const mastered =
		Object.values(state.wordStates).filter(
			(s) => s.stability >= 21 && s.reps >= 5,
		).length + state.knownWords.length;
	const perfectRounds = state.sessions.filter(
		(s) => s.cardsReviewed >= 5 && s.accuracy >= 100,
	).length;
	return {
		totalReviewed: state.reviews.length,
		uniqueWords: unique,
		streak,
		mastered,
		sessions: state.sessions.length,
		bestSpeed: state.speedBest,
		perfectRounds,
		dailyChallenges: state.dailyResults.length,
	};
}

const Ctx = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
	const [state, setState] = useState<StoredState>(() => defaultState());
	const [hydrated, setHydrated] = useState(false);
	const stateRef = useRef(state);
	stateRef.current = state;

	useEffect(() => {
		migrateLegacyCookies();
		// Merge instead of replace: a sign-in (or any mutation) can land before this
		// effect runs on a slow device, and load() must not clobber it.
		setState((prev) => {
			const loaded = load();
			const pristineSettings =
				JSON.stringify(prev.settings) === JSON.stringify(DEFAULT_SETTINGS);
			return {
				...loaded,
				profile: prev.profile ?? loaded.profile,
				settings: pristineSettings ? loaded.settings : prev.settings,
				wordStates: { ...loaded.wordStates, ...prev.wordStates },
				reviews: prev.reviews.length ? prev.reviews : loaded.reviews,
				sessions: prev.sessions.length ? prev.sessions : loaded.sessions,
				myCollection: prev.myCollection.length
					? prev.myCollection
					: loaded.myCollection,
				knownWords: prev.knownWords.length
					? prev.knownWords
					: loaded.knownWords,
				unlockedAchievements: {
					...loaded.unlockedAchievements,
					...prev.unlockedAchievements,
				},
				speedBest: Math.max(prev.speedBest, loaded.speedBest),
				dailyResults: prev.dailyResults.length
					? prev.dailyResults
					: loaded.dailyResults,
				customWords: prev.customWords.length
					? prev.customWords
					: loaded.customWords,
				customCollections: prev.customCollections.length
					? prev.customCollections
					: loaded.customCollections,
				deletedWords: prev.deletedWords.length
					? prev.deletedWords
					: loaded.deletedWords,
				contactMessages: prev.contactMessages.length
					? prev.contactMessages
					: loaded.contactMessages,
				aiUsage: Math.max(prev.aiUsage, loaded.aiUsage),
			};
		});
		setHydrated(true);
	}, []);

	useEffect(() => {
		if (hydrated) {
			try {
				localStorage.setItem(KEY, JSON.stringify(state));
			} catch {
				/* quota */
			}
		}
	}, [state, hydrated]);

	// Theme + accent (applied via the styles domain)
	useEffect(() => {
		if (!hydrated) return;
		applyThemeMode(state.settings.theme);
		applyAccent(state.settings.accent);
	}, [state.settings, hydrated]);

	const studyDays = useMemo(() => {
		const tz =
			state.profile?.timezone ??
			Intl.DateTimeFormat().resolvedOptions().timeZone ??
			"UTC";
		return [
			...new Set(state.reviews.map((r) => dayKey(new Date(r.reviewedAt), tz))),
		];
	}, [state.reviews, state.profile?.timezone]);

	const streak = useMemo(() => {
		const tz =
			state.profile?.timezone ??
			Intl.DateTimeFormat().resolvedOptions().timeZone ??
			"UTC";
		return calculateStreak(studyDays, dayKey(new Date(), tz));
	}, [studyDays, state.profile?.timezone]);

	const checkAchievements = useCallback((next: StoredState) => {
		const tz =
			next.profile?.timezone ??
			Intl.DateTimeFormat().resolvedOptions().timeZone ??
			"UTC";
		const days = [
			...new Set(next.reviews.map((r) => dayKey(new Date(r.reviewedAt), tz))),
		];
		const s = calculateStreak(days, dayKey(new Date(), tz));
		const ctx = buildCtx(next, s);
		const fresh = newlyUnlocked(ctx, next.unlockedAchievements);
		if (fresh.length) {
			const now = new Date().toISOString();
			for (const id of fresh)
				next.unlockedAchievements = { ...next.unlockedAchievements, [id]: now };
			const titles = fresh
				.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title)
				.filter(Boolean)
				.join(", ");
			setTimeout(
				() =>
					toast.success(fill(COPY.store.unlocked_template, { titles }), {
						description: COPY.store.badges_note,
					}),
				50,
			);
		}
		return next;
	}, []);

	const api = useMemo<StoreApi>(
		() => ({
			state,
			hydrated,
			profile: state.profile,
			streak,
			studyDays,
			signInDemo: (name, email, role = "user") => {
				const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
				setState((prev) => ({
					...prev,
					profile: {
						name: name || email.split("@")[0],
						email,
						role,
						goal: prev.profile?.goal ?? "general",
						nativeLanguage: prev.profile?.nativeLanguage ?? "es",
						level: prev.profile?.level ?? "A2",
						dailyMinutes: prev.profile?.dailyMinutes ?? 10,
						onboarded: prev.profile?.onboarded ?? false,
						placementDone: prev.profile?.placementDone ?? false,
						lastStudyDay: prev.profile?.lastStudyDay ?? null,
						timezone: tz,
					},
				}));
				// biome-ignore lint/suspicious/noDocumentCookie: Setting auth cookie on sign in requires synchronous cookie API
				document.cookie = `${SESSION_COOKIE}=demo; path=/; max-age=2592000; samesite=lax`;
			},
			signOut: () => {
				// biome-ignore lint/suspicious/noDocumentCookie: Clearing auth cookie on sign out requires synchronous cookie API
				document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
				// biome-ignore lint/suspicious/noDocumentCookie: Clearing legacy cookie on sign out requires synchronous cookie API
				document.cookie = "pc-session=; path=/; max-age=0; samesite=lax";
				setState((prev) => ({ ...prev, profile: null }));
			},
			updateProfile: (patch) =>
				setState((prev) =>
					prev.profile
						? { ...prev, profile: { ...prev.profile, ...patch } }
						: prev,
				),
			updateSettings: (patch) =>
				setState((prev) => {
					const next = { ...prev, settings: { ...prev.settings, ...patch } };
					if (patch.theme) {
						// force re-apply via effect dependency on settings object
					}
					return next;
				}),
			recordReview: (wordId, rating, correct, durationMs, mode) => {
				let result: UserWordState = newWordState(wordId);
				setState((prev) => {
					const cur = prev.wordStates[wordId] ?? newWordState(wordId);
					result = schedule(cur, rating);
					const log: ReviewLog = {
						wordId,
						rating,
						reviewedAt: new Date().toISOString(),
						durationMs,
						mode,
						correct,
					};
					const next: StoredState = {
						...prev,
						wordStates: { ...prev.wordStates, [wordId]: result },
						reviews: [...prev.reviews, log],
						knownWords:
							rating === 4 && prev.knownWords.includes(wordId)
								? prev.knownWords
								: prev.knownWords.filter((k) => k !== wordId),
					};
					return checkAchievements(next);
				});
				return result;
			},
			completeSession: (rec) =>
				setState((prev) =>
					checkAchievements({
						...prev,
						sessions: [...prev.sessions, { ...rec, id: `s-${Date.now()}` }],
					}),
				),
			toggleMyCollection: (wordId) =>
				setState((prev) => ({
					...prev,
					myCollection: prev.myCollection.includes(wordId)
						? prev.myCollection.filter((x) => x !== wordId)
						: [...prev.myCollection, wordId],
				})),
			markKnown: (wordId) =>
				setState((prev) => {
					const known = prev.knownWords.includes(wordId)
						? prev.knownWords
						: [...prev.knownWords, wordId];
					const cur = prev.wordStates[wordId] ?? newWordState(wordId);
					const masteredState: UserWordState = {
						...cur,
						state: "review",
						stability: Math.max(cur.stability, 30),
						reps: Math.max(cur.reps, 6),
						dueAt: new Date(Date.now() + 30 * 86400000).toISOString(),
						intervalDays: 30,
						lastReview: cur.reps ? cur.lastReview : new Date().toISOString(),
					};
					return checkAchievements({
						...prev,
						knownWords: known,
						wordStates: { ...prev.wordStates, [wordId]: masteredState },
					});
				}),
			resetProgress: () =>
				setState((prev) =>
					checkAchievements({
						...defaultState(),
						profile: prev.profile,
						settings: prev.settings,
					}),
				),
			deleteAccountData: () => {
				// biome-ignore lint/suspicious/noDocumentCookie: Clearing auth cookies on account deletion requires synchronous cookie API
				document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
				// biome-ignore lint/suspicious/noDocumentCookie: Clearing auth cookies on account deletion requires synchronous cookie API
				document.cookie = "pc-session=; path=/; max-age=0; samesite=lax";
				setState(defaultState());
				try {
					localStorage.removeItem(KEY);
				} catch {
					/* noop */
				}
			},
			setSpeedBest: (score) =>
				setState((prev) =>
					checkAchievements({
						...prev,
						speedBest: Math.max(prev.speedBest, score),
					}),
				),
			recordDailyResult: (date, score, total, wordIds) =>
				setState((prev) => {
					const filtered = prev.dailyResults.filter((r) => r.date !== date);
					return checkAchievements({
						...prev,
						dailyResults: [
							...filtered,
							{
								date,
								score,
								total,
								wordIds,
								completedAt: new Date().toISOString(),
							},
						],
					});
				}),
			addCustomWord: (w) =>
				setState((prev) => ({
					...prev,
					customWords: [...prev.customWords.filter((x) => x.id !== w.id), w],
				})),
			updateCustomWord: (w) =>
				setState((prev) => ({
					...prev,
					customWords: [...prev.customWords.filter((x) => x.id !== w.id), w],
				})),
			deleteWord: (id) =>
				setState((prev) => ({
					...prev,
					deletedWords: [...prev.deletedWords.filter((x) => x !== id), id],
					customWords: prev.customWords.filter((x) => x.id !== id),
				})),
			addCustomCollection: (d) =>
				setState((prev) => ({
					...prev,
					customCollections: [
						...prev.customCollections.filter((x) => x.id !== d.id),
						d,
					],
				})),
			addContactMessage: (m) =>
				setState((prev) => ({
					...prev,
					contactMessages: [m, ...prev.contactMessages],
				})),
			incrementAiUsage: () =>
				setState((prev) => ({ ...prev, aiUsage: prev.aiUsage + 1 })),
			dueCount: (ids) => {
				const now = Date.now();
				return ids.filter((id) => {
					const s = state.wordStates[id];
					return !s || new Date(s.dueAt).getTime() <= now;
				}).length;
			},
			achievementCtx: () => buildCtx(stateRef.current, streak),
		}),
		[state, hydrated, streak, studyDays, checkAchievements],
	);

	return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore(): StoreApi {
	const ctx = useContext(Ctx);
	if (!ctx) throw new Error("useStore must be used inside StoreProvider");
	return ctx;
}

export function useAllWords(): WordEntry[] {
	const { state } = useStore();
	return useMemo(() => {
		const customById = new Map(state.customWords.map((w) => [w.id, w]));
		const base = ALL_WORDS.filter(
			(w: WordEntry) => !state.deletedWords.includes(w.id),
		).map((w: WordEntry) => customById.get(w.id) ?? w);
		const extra = state.customWords.filter(
			(w) => !ALL_WORDS.some((b: WordEntry) => b.id === w.id),
		);
		return [...base, ...extra].filter((w) => w.published !== false);
	}, [state.customWords, state.deletedWords]);
}

export function useAllCollections(): Collection[] {
	const { state } = useStore();
	return useMemo(() => {
		return [...COLLECTIONS, ...state.customCollections];
	}, [state.customCollections]);
}
