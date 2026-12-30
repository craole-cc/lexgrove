"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Profile,
  Rating,
  ReviewLog,
  Settings,
  StoredState,
  StudySessionRecord,
  UserWordState,
  WordEntry,
  Deck,
} from "./types";
import { newWordState, schedule } from "./srs";
import { dayKey, calculateStreak } from "./streak";
import { ACHIEVEMENTS, newlyUnlocked } from "./achievements";
import { toast } from "sonner";
import { ALL_WORDS, DECKS } from "@/lib/data/content";
import {
  STORAGE_KEY as KEY,
  SESSION_COOKIE,
  migrateLegacyCookies,
  migrateLegacyStorage,
} from "./storage";

// Mode-aware grove accent: when selected, --primary/--ring come from the
// CSS palettes in globals.css (tuned per light/dark) instead of one override.
export const GROVE_ACCENT = "#3F7D4A";

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  accent: "#3F7D4A",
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
    myDeck: [],
    knownWords: [],
    unlockedAchievements: {},
    speedBest: 0,
    dailyResults: [],
    customWords: [],
    customDecks: [],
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
    const parsed = JSON.parse(raw) as StoredState;
    return {
      ...defaultState(),
      ...parsed,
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
  toggleMyDeck: (wordId: string) => void;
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
  addCustomDeck: (d: Deck) => void;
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
        myDeck: prev.myDeck.length ? prev.myDeck : loaded.myDeck,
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
        customDecks: prev.customDecks.length
          ? prev.customDecks
          : loaded.customDecks,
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

  // Theme + accent
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    const dark =
      state.settings.theme === "dark" ||
      (state.settings.theme === "system" && prefersDark);
    root.classList.toggle("dark", dark);
    if (state.settings.accent === GROVE_ACCENT) {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--ring");
    } else {
      root.style.setProperty("--primary", state.settings.accent);
      root.style.setProperty("--ring", state.settings.accent);
    }
    root.style.colorScheme = dark ? "only dark" : "only light";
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
          toast.success(`Achievement unlocked: ${titles}`, {
            description: "See Progress to view your badges.",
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
        document.cookie = `${SESSION_COOKIE}=demo; path=/; max-age=2592000; samesite=lax`;
      },
      signOut: () => {
        document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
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
      toggleMyDeck: (wordId) =>
        setState((prev) => ({
          ...prev,
          myDeck: prev.myDeck.includes(wordId)
            ? prev.myDeck.filter((x) => x !== wordId)
            : [...prev.myDeck, wordId],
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
        document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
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
      addCustomDeck: (d) =>
        setState((prev) => ({
          ...prev,
          customDecks: [...prev.customDecks.filter((x) => x.id !== d.id), d],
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

export function useAllDecks(): Deck[] {
  const { state } = useStore();
  return useMemo(() => {
    return [...DECKS, ...state.customDecks];
  }, [state.customDecks]);
}
