"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Flame,
  Home,
  Keyboard,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/controls";
import { Badge } from "@/components/ui/card";
import { CefrBadge, EmptyState, SpeakButton } from "@/components/shared";
import { useAllWords, useAllDecks, useStore } from "@/lib/store";
import { LAST_SESSION_KEY } from "@/lib/storage";
import {
  buildCards,
  buildSessionWords,
  sessionSizeForMinutes,
  blankOutExample,
  distractorDefinitions,
  builderShuffle,
  formatInterval,
  type StudyCard,
} from "@/lib/session";
import { newWordState, schedule } from "@/lib/srs";
import { answersMatch, isClose } from "@/lib/answers";
import type { Rating, WordEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LANGUAGES } from "@/lib/data/content";

const ROUND_TYPES = [
  { id: "flip" as const, label: "Flip card" },
  { id: "fill" as const, label: "Fill the particle" },
  { id: "match" as const, label: "Meaning match" },
  { id: "listen" as const, label: "Listen & type" },
  { id: "builder" as const, label: "Sentence builder" },
];

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        left: (i * 37.7) % 100,
        delay: (i % 10) * 0.12,
        duration: 2.2 + (i % 7) * 0.25,
        color: ["var(--primary)", "var(--accent)", "#f59e0b", "#15803d"][i % 4],
        rotate: (i * 47) % 360,
        size: 7 + (i % 4) * 3,
      })),
    [],
  );
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          initial={{ y: -30, opacity: 1, rotate: 0 }}
          animate={{ y: "110vh", opacity: [1, 1, 0.7], rotate: p.rotate + 540 }}
          transition={{ duration: p.duration, delay: p.delay, ease: "easeIn" }}
          style={{
            left: `${p.left}%`,
            background: p.color,
            width: p.size,
            height: p.size * 0.5,
            borderRadius: 2,
            position: "absolute",
            top: 0,
          }}
        />
      ))}
    </div>
  );
}

interface AnswerRecord {
  wordId: string;
  correct: boolean;
  durationMs: number;
}

export function StudyClient() {
  const words = useAllWords();
  const decks = useAllDecks();
  const { profile, state, recordReview, completeSession } = useStore();
  const search = useSearchParams();
  const router = useRouter();

  const deckParam = search.get("deck");
  const wordsParam = search.get("words");
  const sourceParam = search.get("source");

  const [queue, setQueue] = useState<StudyCard[]>([]);
  const [index, setIndex] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [cardStartedAt, setCardStartedAt] = useState<number>(Date.now());
  const [flipped, setFlipped] = useState(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    rating: Rating;
    title: string;
    body: React.ReactNode;
  } | null>(null);
  const [records, setRecords] = useState<AnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);
  const [listenText, setListenText] = useState("");
  const [builderUsed, setBuilderUsed] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [online, setOnline] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    on();
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);

  const duePool = useMemo(() => {
    if (wordsParam) return wordsParam.split(",").filter(Boolean);
    if (deckParam) {
      const d = decks.find((x) => x.id === deckParam);
      return d?.wordIds ?? [];
    }
    if (sourceParam === "mydeck") return state.myDeck;
    return undefined;
  }, [wordsParam, deckParam, sourceParam, decks, state.myDeck]);

  const previewWords = useMemo(() => {
    if (!profile) return [];
    const size = sessionSizeForMinutes(profile.dailyMinutes);
    const poolWords = duePool?.length
      ? words.filter((w) => duePool.includes(w.id))
      : words;
    return buildSessionWords(
      poolWords,
      state.wordStates,
      profile.level,
      size,
      duePool?.length ? duePool : undefined,
    );
  }, [words, state.wordStates, profile, duePool]);

  const dueNow = useMemo(() => {
    const now = Date.now();
    return words.filter((w) => {
      const s = state.wordStates[w.id];
      return s && new Date(s.dueAt).getTime() <= now;
    }).length;
  }, [words, state.wordStates]);

  const current: StudyCard | undefined = queue[index];
  const currentWord: WordEntry | undefined = current
    ? words.find((w) => w.id === current.wordId)
    : undefined;

  function startSession(poolWords: WordEntry[]) {
    if (!poolWords.length) {
      toast.error("No words available for this session yet.");
      return;
    }
    setQueue(buildCards(poolWords));
    setIndex(0);
    setRecords([]);
    setFinished(false);
    setFeedback(null);
    setFlipped(false);
    setStartedAt(Date.now());
    setCardStartedAt(Date.now());
    localStorage.setItem(
      LAST_SESSION_KEY,
      JSON.stringify({
        at: new Date().toISOString(),
        wordIds: poolWords.map((w) => w.id),
      }),
    );
  }

  function resetCardState() {
    setFlipped(false);
    setFeedback(null);
    setListenText("");
    setBuilderUsed([]);
    setAttempts(0);
    setCardStartedAt(Date.now());
  }

  function advance() {
    const next = index + 1;
    if (next >= queue.length) {
      const totalCorrect = records.filter((r) => r.correct).length;
      const accuracy = records.length
        ? Math.round((totalCorrect / records.length) * 100)
        : 0;
      completeSession({
        startedAt: new Date(startedAt ?? Date.now()).toISOString(),
        endedAt: new Date().toISOString(),
        cardsReviewed: records.length,
        correct: totalCorrect,
        accuracy,
        durationMs: Date.now() - (startedAt ?? Date.now()),
      });
      setFinished(true);
    } else {
      setIndex(next);
    }
    resetCardState();
  }

  function applyRating(
    rating: Rating,
    correct: boolean,
    title: string,
    body: React.ReactNode,
  ) {
    if (!current || !currentWord) return;
    const duration = Math.max(300, Date.now() - cardStartedAt);
    recordReview(current.wordId, rating, correct, duration, current.type);
    setRecords((prev) => [
      ...prev,
      { wordId: current.wordId, correct, durationMs: duration },
    ]);
    if (rating === 1 && !current.requeued) {
      setQueue((prev) => [
        ...prev,
        {
          ...current,
          type:
            current.type === "fill" ||
            current.type === "match" ||
            current.type === "builder" ||
            current.type === "listen"
              ? "flip"
              : current.type,
          requeued: true,
          seed: current.seed + 999,
        },
      ]);
    }
    setFeedback({ correct, rating, title, body });
  }

  function ratingFor(correct: boolean): Rating {
    const duration = Date.now() - cardStartedAt;
    if (!correct) return 1;
    if (attempts > 0) return 2;
    if (duration > 15000) return 2;
    if (duration < 4000 && attempts === 0) return 4;
    return 3;
  }

  function feedbackBody(word: WordEntry, extra?: string) {
    return (
      <div>
        <p>
          <strong>{word.headword}</strong> — {word.definition}
        </p>
        {extra ? <p className="mt-1">{extra}</p> : null}
        <p className="mt-1 italic text-muted-foreground">
          “{word.examples[0]}”
        </p>
        <p className="mt-1 text-muted-foreground">{word.usageNote}</p>
      </div>
    );
  }

  function answerMultiple(correct: boolean, chosenLabel: string) {
    if (!currentWord || feedback) return;
    setAttempts((a) => a + 1);
    const rating = ratingFor(correct);
    const title = correct
      ? rating === 4
        ? "Excellent — fast and right!"
        : "Correct!"
      : `Not quite — you chose “${chosenLabel}”.`;
    const extra = correct
      ? undefined
      : current?.type === "fill"
        ? `The correct particle completes “${currentWord.headword}”. Say the whole phrase aloud once: ${currentWord.headword}.`
        : `The correct meaning is shown below.`;
    applyRating(rating, correct, title, feedbackBody(currentWord, extra));
  }

  function checkListen() {
    if (!currentWord || feedback) return;
    if (!listenText.trim()) {
      toast.error("Type what you hear first, then press Check.");
      return;
    }
    setAttempts((a) => a + 1);
    const ok = answersMatch(currentWord.headword, listenText);
    const close = !ok && isClose(currentWord.headword, listenText);
    const rating = ratingFor(ok);
    const title = ok
      ? "Exactly right!"
      : close
        ? "Very close — check the spelling."
        : "Not quite — listen again in the answer below.";
    applyRating(
      rating,
      ok,
      title,
      feedbackBody(
        currentWord,
        ok
          ? undefined
          : `You typed “${listenText.trim()}”. Listen for each word, then repeat: ${currentWord.headword}.`,
      ),
    );
  }

  function checkBuilder(sentence: string) {
    if (!currentWord || feedback) return;
    setAttempts((a) => a + 1);
    const built = builderUsed.map((i) => sentenceWords[i]).join(" ");
    if (!built.trim()) {
      toast.error("Tap words below to build the sentence first.");
      return;
    }
    const ok = answersMatch(sentence, built);
    const rating = ratingFor(ok);
    applyRating(
      rating,
      ok,
      ok ? "Perfect sentence!" : "That order does not work yet.",
      feedbackBody(currentWord, ok ? undefined : `Correct order: ${sentence}`),
    );
  }

  // Keyboard: Space flips (flip cards), 1-4 rate after flip, Enter advances after feedback.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (finished || !current) return;
      const target = e.target as HTMLElement;
      const typing =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA";
      if (
        e.code === "Space" &&
        !typing &&
        current.type === "flip" &&
        !flipped
      ) {
        e.preventDefault();
        setFlipped(true);
        return;
      }
      if (feedback) {
        if (e.key === "Enter" && !typing) {
          e.preventDefault();
          advance();
        }
        return;
      }
      if (
        current.type === "flip" &&
        flipped &&
        ["1", "2", "3", "4"].includes(e.key)
      ) {
        const r = Number(e.key) as Rating;
        applyRating(
          r,
          r >= 3,
          r === 1
            ? "You will see this again in 10 minutes."
            : r === 2
              ? "Logged as Hard."
              : r === 4
                ? "Excellent — longer interval."
                : "Logged as Good.",
          feedbackBody(currentWord!),
        );
      }
      if (current.type === "listen" && e.key === "Enter" && typing)
        checkListen();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    current,
    flipped,
    feedback,
    finished,
    index,
    queue,
    records,
    listenText,
    builderUsed,
    attempts,
  ]);

  useEffect(() => {
    if (current?.type === "listen") inputRef.current?.focus();
  }, [current, index]);
  const builderSentence = currentWord?.examples[0] ?? "";
  const sentenceWords = useMemo(
    () => builderShuffle(builderSentence, current?.seed ?? 1),
    [builderSentence, current?.seed],
  );

  if (!profile) return null;

  const langLabel = LANGUAGES.find(
    (l) => l.code === profile.nativeLanguage,
  )?.label;

  if (finished) {
    const totalCorrect = records.filter((r) => r.correct).length;
    const accuracy = records.length
      ? Math.round((totalCorrect / records.length) * 100)
      : 0;
    const secs = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
    const strong = accuracy >= 80 && records.length >= 5;
    return (
      <div>
        {strong ? <Confetti /> : null}
        <div className="mx-auto max-w-2xl py-8 text-center" aria-live="polite">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary text-primary-foreground">
            <Trophy className="size-8" aria-hidden />
          </span>
          <h1 className="mt-4 font-display text-4xl font-semibold">
            {strong
              ? "Outstanding session!"
              : accuracy >= 60
                ? "Session complete — well done"
                : "Session complete"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {accuracy >= 80
              ? "Your memory is getting stronger every day. Keep this rhythm going."
              : "Every review — even the tricky ones — made the schedule smarter. Mistakes today become fluency tomorrow."}
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {[
              { v: `${records.length}`, l: "cards reviewed" },
              { v: `${accuracy}%`, l: "accuracy" },
              {
                v: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`,
                l: "time",
              },
            ].map((s) => (
              <div
                key={s.l}
                className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
              >
                <p className="font-display text-3xl font-bold">{s.v}</p>
                <p className="text-xs text-muted-foreground">{s.l}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Flame className="size-4 text-primary" aria-hidden /> Streak updated
            — your next reviews are scheduled by FSRS.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={() => startSession(previewWords)}>
              <RotateCcw aria-hidden /> Study again
            </Button>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <Home aria-hidden /> Dashboard
            </Link>
            <Link
              href="/practice"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              <Play aria-hidden /> Play a game
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!current || !currentWord) {
    const recommended = decks.find((d) => d.goal === profile.goal) ?? decks[1];
    return (
      <div className="mx-auto max-w-3xl py-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">
            Study session
          </h1>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
              online
                ? "bg-accent/15 text-accent"
                : "bg-warning/15 text-warning",
            )}
          >
            {online ? (
              <Wifi className="size-3.5" aria-hidden />
            ) : (
              <WifiOff className="size-3.5" aria-hidden />
            )}
            {online ? "Online" : "Offline — deck cached"}
          </span>
        </div>
        <p className="mt-2 text-muted-foreground">
          Mix of flip cards, particles, listening and sentence building.
          Keyboard: <kbd className="rounded bg-muted px-1.5">Space</kbd> to
          flip, <kbd className="rounded bg-muted px-1.5">1–4</kbd> to rate,{" "}
          <kbd className="rounded bg-muted px-1.5">Enter</kbd> for next.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-primary/40 bg-primary/5 p-6">
            <p className="text-sm font-semibold text-primary">
              Today’s session
            </p>
            <p className="mt-2 font-display text-4xl font-bold">
              {previewWords.length} cards
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              ≈ {Math.max(1, Math.round(previewWords.length * 0.3))} minutes ·{" "}
              {dueNow} due now
              {previewWords.length
                ? ` · first: ${previewWords[0].headword}`
                : ""}
            </p>
            <Button
              size="lg"
              className="mt-4 w-full"
              onClick={() => startSession(previewWords)}
              disabled={!previewWords.length}
            >
              <Play aria-hidden /> Start today’s session
            </Button>
          </div>
          <div className="space-y-3">
            {state.myDeck.length ? (
              <button
                type="button"
                onClick={() =>
                  startSession(words.filter((w) => state.myDeck.includes(w.id)))
                }
                className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-left shadow-[var(--shadow-soft)] hover:border-primary"
              >
                <span>
                  <strong>My Deck</strong>{" "}
                  <span className="text-sm text-muted-foreground">
                    · {state.myDeck.length} saved words
                  </span>
                </span>
                <ArrowRight className="size-4" aria-hidden />
              </button>
            ) : (
              <Link
                href="/library"
                className="flex min-h-11 items-center justify-between rounded-2xl border border-dashed border-border bg-card px-4 py-3 hover:border-primary"
              >
                <span>
                  <strong>My Deck is empty</strong>{" "}
                  <span className="text-sm text-muted-foreground">
                    · add words in the library
                  </span>
                </span>
                <BookOpen className="size-4" aria-hidden />
              </Link>
            )}
            {recommended ? (
              <button
                type="button"
                onClick={() =>
                  startSession(
                    words
                      .filter((w) => recommended.wordIds.includes(w.id))
                      .slice(0, sessionSizeForMinutes(profile.dailyMinutes)),
                  )
                }
                className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-left shadow-[var(--shadow-soft)] hover:border-primary"
              >
                <span>
                  <strong>{recommended.name}</strong>{" "}
                  <span className="block text-xs text-muted-foreground">
                    Recommended for {profile.level} · {profile.goal}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0" aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                startSession(
                  buildSessionWords(
                    words.filter((w) => w.type === "phrasal"),
                    state.wordStates,
                    profile.level,
                    sessionSizeForMinutes(profile.dailyMinutes),
                  ),
                )
              }
              className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-left shadow-[var(--shadow-soft)] hover:border-primary"
            >
              <span>
                <strong>Phrasal verb sprint</strong>{" "}
                <span className="block text-xs text-muted-foreground">
                  Only phrasal verbs near your level
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </button>
          </div>
        </div>
        {previewWords.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="Nothing due right now"
              description="You are all caught up — brilliant. Add new words from the library or start the phrasal sprint above to keep building."
              actionLabel="Browse the library"
              actionHref="/library"
            />
          </div>
        ) : null}
        <p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
          <Keyboard className="size-4" aria-hidden /> Large tap targets and full
          keyboard support. Sessions work offline once started — progress is
          saved on this device.
        </p>
      </div>
    );
  }

  const word = currentWord;
  const stretchSentence = word.examples[0];

  const ratingButtons = (["Again", "Hard", "Good", "Easy"] as const).map(
    (label, i) => {
      const r = (i + 1) as Rating;
      const cur = state.wordStates[word.id] ?? newWordState(word.id);
      const days = schedule(cur, r).intervalDays;
      return { label, r, days: formatInterval(days) };
    },
  );

  return (
    <div className="mx-auto max-w-2xl py-4">
      <div className="flex items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-muted-foreground hover:text-primary"
        >
          <span aria-hidden>←</span> End & save
        </button>
        <span className="font-medium" aria-live="polite">
          Card {Math.min(index + 1, queue.length)} of {queue.length}
        </span>
        <Badge>
          {ROUND_TYPES.find((t) => t.id === current.type)?.label}
          {current.requeued ? " · review" : ""}
        </Badge>
      </div>
      <div
        className="mt-2 h-3 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={Math.round((index / Math.max(1, queue.length)) * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Session progress"
      >
        <motion.div
          className="h-full bg-primary"
          animate={{ width: `${(index / queue.length) * 100}%` }}
          transition={{ type: "spring", stiffness: 90, damping: 20 }}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${current.wordId}-${index}-${current.type}`}
          initial={{ opacity: 0, y: 16, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="mt-5"
        >
          {current.type === "flip" ? (
            <div>
              <div className="flip-scene">
                <motion.div
                  className="flip-inner relative h-80 cursor-pointer sm:h-72"
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ type: "spring", stiffness: 130, damping: 19 }}
                  onClick={() => !feedback && setFlipped(true)}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    flipped
                      ? `${word.headword} answer shown`
                      : "Press space or tap to flip card"
                  }
                  onKeyDown={(e) => {
                    if ((e.key === " " || e.key === "Enter") && !flipped) {
                      e.preventDefault();
                      setFlipped(true);
                    }
                  }}
                >
                  <div className="flip-face absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] border border-border bg-card p-6 text-center shadow-[var(--shadow-soft)]">
                    <CefrBadge level={word.cefr} />
                    <p className="mt-4 font-display text-4xl font-semibold sm:text-5xl">
                      {word.headword}
                    </p>
                    {word.ipa ? (
                      <p className="mt-2 text-muted-foreground">
                        {word.ipa} · {word.pos}
                      </p>
                    ) : (
                      <p className="mt-2 text-muted-foreground">{word.pos}</p>
                    )}
                    <div className="mt-4 flex items-center gap-2">
                      <SpeakButton text={word.headword} />{" "}
                      <span className="text-sm text-muted-foreground">
                        Space / tap to reveal
                      </span>
                    </div>
                  </div>
                  <div className="flip-face flip-back absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] border border-border bg-primary p-6 text-center text-primary-foreground shadow-[var(--shadow-soft)]">
                    <p className="font-display text-2xl font-semibold sm:text-3xl">
                      {word.definition}
                    </p>
                    <p className="mt-3 max-w-md italic">“{word.examples[0]}”</p>
                    {word.translations[profile.nativeLanguage] ? (
                      <p className="mt-2 text-sm opacity-90">
                        {langLabel}: {word.translations[profile.nativeLanguage]}
                      </p>
                    ) : null}
                    <p className="mt-3 max-w-md text-xs opacity-80">
                      {word.type === "phrasal"
                        ? `${word.separable ? "Separable" : "Inseparable"} · ${word.transitive} · ${word.register}`
                        : word.usageNote}
                    </p>
                  </div>
                </motion.div>
              </div>
              {!flipped && !feedback ? (
                <Button
                  size="lg"
                  className="mt-4 w-full"
                  onClick={() => setFlipped(true)}
                >
                  Reveal answer{" "}
                  <span aria-hidden className="opacity-70">
                    (Space)
                  </span>
                </Button>
              ) : null}
              {flipped && !feedback ? (
                <div
                  className="mt-4"
                  role="group"
                  aria-label="How well did you know this?"
                >
                  <p className="mb-2 text-center text-sm font-medium">
                    How well did you know it?{" "}
                    <span className="text-muted-foreground">(keys 1–4)</span>
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {ratingButtons.map(({ label, r, days }, i) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          applyRating(
                            r,
                            r >= 3,
                            r === 1
                              ? "You will see this again in 10 minutes."
                              : r === 2
                                ? "Logged as Hard — shorter interval."
                                : r === 4
                                  ? "Excellent — much longer interval."
                                  : "Logged as Good.",
                            feedbackBody(word),
                          )
                        }
                        className={cn(
                          "min-h-[4.5rem] rounded-2xl border px-2 py-3 text-center shadow-sm transition active:scale-95",
                          label === "Again" &&
                            "border-destructive/40 bg-destructive/10 hover:bg-destructive/15",
                          label === "Hard" &&
                            "border-warning/40 bg-warning/10 hover:bg-warning/15",
                          label === "Good" &&
                            "border-accent/40 bg-accent/10 hover:bg-accent/15",
                          label === "Easy" &&
                            "border-success/40 bg-success/10 hover:bg-success/15",
                        )}
                      >
                        <span className="block text-sm font-bold sm:text-base">
                          {label}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          {days} · {i + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {current.type === "fill" ? (
            <FillCard
              word={word}
              seed={current.seed}
              disabled={Boolean(feedback)}
              onAnswer={(ok, label) => answerMultiple(ok, label)}
            />
          ) : null}

          {current.type === "match" ? (
            <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    What does this mean?
                  </p>
                  <p className="mt-2 font-display text-4xl font-semibold">
                    {word.headword}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {word.pos} · {word.cefr}
                  </p>
                </div>
                <SpeakButton text={word.headword} />
              </div>
              <div className="mt-5 grid gap-2.5">
                {distractorDefinitions(word, words).map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => answerMultiple(d === word.definition, d)}
                    className={cn(
                      "min-h-12 rounded-xl border border-border bg-background px-4 py-3 text-left text-sm transition hover:border-primary hover:bg-primary/5 active:scale-[0.99] disabled:cursor-not-allowed",
                      feedback &&
                        d === word.definition &&
                        "border-success bg-success/10 font-semibold",
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {current.type === "listen" ? (
            <div className="rounded-[1.75rem] border border-border bg-card p-6 text-center shadow-[var(--shadow-soft)]">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Listen & type — what do you hear?
              </p>
              <div className="mt-4 flex justify-center">
                <SpeakButton
                  text={word.headword}
                  label="Play audio. Listen and type the phrase."
                  className="size-16 rounded-full [&_svg]:size-7"
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Tap to hear it. Repeat as many times as you need — honest effort
                is the point.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  checkListen();
                }}
                className="mt-5 flex gap-2"
              >
                <label htmlFor="listen-input" className="sr-only">
                  Type the phrase you heard
                </label>
                <Input
                  ref={inputRef}
                  id="listen-input"
                  value={listenText}
                  onChange={(e) => setListenText(e.target.value)}
                  placeholder="Type the phrase…"
                  autoComplete="off"
                  disabled={Boolean(feedback)}
                  className="text-center text-lg"
                />
                <Button type="submit" disabled={Boolean(feedback)}>
                  Check
                </Button>
              </form>
            </div>
          ) : null}

          {current.type === "builder" ? (
            <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Build the sentence
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tap words in order, then check. ({word.headword})
              </p>
              <div
                className="mt-4 min-h-14 rounded-xl border-2 border-dashed border-border bg-background px-3 py-3"
                aria-label="Your sentence so far"
              >
                {builderUsed.length === 0 ? (
                  <span className="text-sm text-muted-foreground">
                    Your sentence will appear here…
                  </span>
                ) : (
                  builderUsed.map((wi, pos) => (
                    <button
                      key={`${wi}-${pos}`}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() =>
                        setBuilderUsed((prev) =>
                          prev.filter((_, i) => i !== pos),
                        )
                      }
                      className="mr-1.5 mt-0.5 inline-flex min-h-9 items-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground"
                    >
                      {sentenceWords[wi]}
                    </button>
                  ))
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Word bank">
                {sentenceWords.map((w, wi) =>
                  builderUsed.includes(wi) ? null : (
                    <button
                      key={`${w}-${wi}`}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => setBuilderUsed((prev) => [...prev, wi])}
                      className="min-h-11 rounded-xl border border-border bg-background px-3.5 text-sm font-medium shadow-sm transition hover:border-primary active:scale-95 disabled:opacity-50"
                    >
                      {w}
                    </button>
                  ),
                )}
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => checkBuilder(stretchSentence)}
                  disabled={Boolean(feedback) || !builderUsed.length}
                >
                  Check sentence
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setBuilderUsed([])}
                  disabled={Boolean(feedback)}
                >
                  Clear
                </Button>
              </div>
            </div>
          ) : null}
        </motion.div>
      </AnimatePresence>

      {feedback ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          role="status"
          aria-live="polite"
          className={cn(
            "mt-4 rounded-2xl border p-5 shadow-[var(--shadow-soft)]",
            feedback.correct
              ? "border-success/40 bg-success/10"
              : "border-warning/40 bg-warning/10",
          )}
        >
          <p className="flex items-center gap-2 font-display text-lg font-semibold">
            {feedback.correct ? (
              <Check className="size-5 text-success" aria-hidden />
            ) : (
              <X className="size-5 text-warning" aria-hidden />
            )}
            {feedback.title}
          </p>
          <div className="mt-2 text-sm leading-relaxed">{feedback.body}</div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <SpeakButton text={word.headword} />
            <span className="text-sm text-muted-foreground">
              Rating {feedback.rating}/4 saved to your schedule.
            </span>
            <Button className="ml-auto" size="lg" onClick={advance}>
              Next <ArrowRight aria-hidden />
            </Button>
          </div>
        </motion.div>
      ) : null}
      <p className="mt-4 text-center text-xs text-muted-foreground">
        {online
          ? "Saved on this device"
          : "Offline — saved on this device, will sync when you reconnect"}{" "}
        · {records.length} reviewed this session
      </p>
    </div>
  );
}

function FillCard({
  word,
  seed,
  disabled,
  onAnswer,
}: {
  word: WordEntry;
  seed: number;
  disabled: boolean;
  onAnswer: (ok: boolean, label: string) => void;
}) {
  const sentence = blankOutExample(word);
  const parts = word.headword.split(" ");
  const particle = parts[parts.length - 1];
  const options = useMemo(() => {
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
      "along",
      "across",
    ];
    const distractors = pool.filter(
      (p) => p !== particle && (!parts.includes(p) || p === particle),
    );
    // deterministic pseudo-shuffle from seed
    let s = seed >>> 0 || 1;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const picks: string[] = [];
    while (picks.length < 3 && distractors.length) {
      picks.push(
        distractors.splice(Math.floor(rand() * distractors.length), 1)[0],
      );
    }
    const all = [particle, ...picks];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  }, [particle, parts, seed]);

  if (!sentence)
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        This phrase cannot be practised as fill-in-the-blank.{" "}
        <span className="text-muted-foreground">({word.headword})</span>
      </div>
    );
  const [before, after] = sentence.split("___");
  return (
    <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Complete the phrasal verb
      </p>
      <p className="mt-4 font-display text-2xl leading-snug">
        {before}
        <span
          className="mx-1 inline-block min-w-20 border-b-4 border-primary px-2 text-center text-primary"
          aria-label="blank"
        >
          ___
        </span>
        {after}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Hint: the verb is in the sentence — choose the particle that completes{" "}
        <strong>{word.headword}</strong>.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        {options.map((p) => (
          <button
            key={p}
            type="button"
            disabled={disabled}
            onClick={() => onAnswer(p === particle, p)}
            className={cn(
              "min-h-12 rounded-xl border border-border bg-background px-4 text-base font-semibold transition hover:border-primary hover:bg-primary/5 active:scale-[0.98] disabled:opacity-60",
              disabled && p === particle && "border-success bg-success/10",
            )}
          >
            {parts[0]} <span className="text-primary">{p}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        <Volume2 className="size-4" aria-hidden /> Hear the full phrase after
        answering — or use the audio on the answer screen.
      </div>
    </div>
  );
}
