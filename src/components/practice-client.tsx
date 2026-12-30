"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  CalendarCheck,
  Check,
  Copy,
  GripVertical,
  Home,
  Play,
  RotateCcw,
  Share2,
  Timer,
  Trophy,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { PageHeader, SpeakButton } from "@/components/shared";
import { useAllWords, useStore } from "@/lib/store";
import { hashString, seededShuffle } from "@/lib/answers";
import { blankOutExample, distractorDefinitions } from "@/lib/session";
import { verbAndParticle } from "@/lib/data/content";
import { dayKey } from "@/lib/streak";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/types";

type Mode = "hub" | "speed" | "builder" | "daily";

interface Q {
  word: WordEntry;
  kind: "meaning" | "fill";
  options: string[];
  answer: string;
  sentence?: string;
}

function makeQuestions(
  pool: WordEntry[],
  count: number,
  seed: number,
  kinds: ("meaning" | "fill")[],
): Q[] {
  const shuffled = seededShuffle(pool, seed);
  const out: Q[] = [];
  for (const w of shuffled) {
    if (out.length >= count) break;
    const kind = kinds[out.length % kinds.length];
    if (kind === "fill") {
      if (w.type !== "phrasal") continue;
      const sentence = blankOutExample(w) ?? undefined;
      if (!sentence) continue;
      const { particle } = verbAndParticle(w.headword);
      const options = seededShuffle(
        [
          particle,
          ...[
            "up",
            "down",
            "off",
            "on",
            "for",
            "after",
            "with",
            "into",
            "over",
            "away",
          ]
            .filter((p) => p !== particle)
            .slice(0, 3),
        ],
        seed + out.length * 17 + 3,
      );
      // options above may include duplicates after filter slice — normalise unique 4
      const uniq = [...new Set(options)].slice(0, 4);
      out.push({
        word: w,
        kind,
        options:
          uniq.length === 4
            ? uniq
            : seededShuffle(
                [
                  ...new Set(
                    [particle, "up", "down", "off", "on"].filter(
                      (v, i, a) =>
                        (a.indexOf(v) === i && v !== particle) ||
                        v === particle,
                    ),
                  ),
                ].slice(0, 4),
                seed + out.length,
              ),
        answer: particle,
        sentence,
      });
    } else {
      out.push({
        word: w,
        kind,
        options: distractorDefinitions(w, pool),
        answer: w.definition,
      });
    }
  }
  return out;
}

export function PracticeClient() {
  const words = useAllWords();
  const { profile, state, recordReview, setSpeedBest, recordDailyResult } =
    useStore();
  const [mode, setMode] = useState<Mode>("hub");

  const phrasal = useMemo(
    () => words.filter((w) => w.type === "phrasal"),
    [words],
  );
  const todayKey = dayKey(new Date(), "UTC");
  const todayResult = state.dailyResults.find((r) => r.date === todayKey);

  if (!profile) return null;

  if (mode === "speed")
    return (
      <SpeedRound
        pool={phrasal}
        onExit={() => setMode("hub")}
        best={state.speedBest}
        onBest={setSpeedBest}
        recordReview={recordReview}
      />
    );
  if (mode === "builder")
    return (
      <Builder
        pool={phrasal}
        onExit={() => setMode("hub")}
        recordReview={recordReview}
        level={profile.level}
      />
    );
  if (mode === "daily")
    return (
      <DailyChallenge
        pool={words}
        phrasal={phrasal}
        todayKey={todayKey}
        existing={todayResult}
        onExit={() => setMode("hub")}
        recordReview={recordReview}
        saveResult={recordDailyResult}
      />
    );

  return (
    <div>
      <PageHeader
        title="Practice modes"
        subtitle="Short games that still count: every answer feeds your spaced-repetition schedule."
      />
      <div className="grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Timer className="size-6" aria-hidden />
          </span>
          <h2 className="mt-3 font-display text-xl font-semibold">
            Speed Round
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            60 seconds. As many phrasal-verb questions as you can. Personal
            best: <strong className="text-foreground">{state.speedBest}</strong>
            .
          </p>
          <Button className="mt-4 w-full" onClick={() => setMode("speed")}>
            <Play aria-hidden /> Start 60-second round
          </Button>
        </article>
        <article className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <span className="grid size-12 place-items-center rounded-xl bg-accent text-accent-foreground">
            <GripVertical className="size-6" aria-hidden />
          </span>
          <h2 className="mt-3 font-display text-xl font-semibold">
            Phrasal Verb Builder
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Drag the right particle onto the verb to make a real phrasal verb —
            six phrases per round.
          </p>
          <Button
            className="mt-4 w-full"
            variant="accent"
            onClick={() => setMode("builder")}
          >
            <Play aria-hidden /> Build phrases
          </Button>
        </article>
        <article className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <span className="grid size-12 place-items-center rounded-xl bg-warning text-white">
            <CalendarCheck className="size-6" aria-hidden />
          </span>
          <h2 className="mt-3 font-display text-xl font-semibold">
            Daily Challenge
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Five fixed questions for everyone today ({todayKey}).{" "}
            {todayResult ? (
              <>
                Done — you scored{" "}
                <strong className="text-foreground">
                  {todayResult.score}/{todayResult.total}
                </strong>
                .
              </>
            ) : (
              "Not played yet today."
            )}
          </p>
          <Button
            className="mt-4 w-full"
            variant="secondary"
            onClick={() => setMode("daily")}
          >
            <Play aria-hidden />{" "}
            {todayResult ? "View my result card" : "Play today’s challenge"}
          </Button>
        </article>
      </div>
      <p className="mt-5 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        Tip: wrong answers in games are logged as “Again” and correct ones as
        “Good”, so games move words in your schedule too — practice truly is
        never wasted.
      </p>
    </div>
  );
}

function SpeedRound({
  pool,
  onExit,
  best,
  onBest,
  recordReview,
}: {
  pool: WordEntry[];
  onExit: () => void;
  best: number;
  onBest: (n: number) => void;
  recordReview: ReturnType<typeof useStore>["recordReview"];
}) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [timeLeft, setTimeLeft] = useState(60);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [last, setLast] = useState<null | boolean>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef(0);

  function start() {
    const qs = makeQuestions(pool, 40, Math.floor(Math.random() * 1e9), [
      "meaning",
      "fill",
    ]);
    setQuestions(qs);
    setIdx(0);
    setScore(0);
    setAnswered(0);
    setLast(null);
    setTimeLeft(60);
    setPhase("playing");
    startRef.current = Date.now();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 0.1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setPhase("done");
          return 0;
        }
        return Math.round((t - 0.1) * 10) / 10;
      });
    }, 100);
  }

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
    },
    [],
  );
  useEffect(() => {
    if (phase === "done") onBest(score);
  }, [phase, score, onBest]);

  const q = questions[idx];

  function answer(opt: string) {
    if (!q || phase !== "playing" || last !== null) return;
    const ok = opt === q.answer;
    setLast(ok);
    setAnswered((a) => a + 1);
    if (ok) setScore((s) => s + 1);
    recordReview(
      q.word.id,
      ok ? 3 : 1,
      ok,
      Math.max(400, Date.now() - startRef.current),
      "speed",
    );
    setTimeout(() => {
      setLast(null);
      setIdx((i) => i + 1);
    }, 650);
  }

  if (phase === "ready") {
    return (
      <div className="mx-auto max-w-xl py-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary text-primary-foreground">
          <Timer className="size-8" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-3xl font-semibold">
          Speed Round — 60 seconds
        </h1>
        <p className="mt-2 text-muted-foreground">
          Meaning and particle questions from phrasal verbs. Personal best:{" "}
          <strong>{best}</strong>. Trust your first instinct — there is no
          penalty beyond the clock.
        </p>
        <Button size="lg" className="mt-5" onClick={start}>
          <Play aria-hidden /> Start
        </Button>
        <div className="mt-3">
          <Button variant="ghost" onClick={onExit}>
            Back to practice
          </Button>
        </div>
      </div>
    );
  }
  if (phase === "done") {
    const acc = answered ? Math.round((score / answered) * 100) : 0;
    return (
      <div className="mx-auto max-w-xl py-8 text-center" aria-live="polite">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary text-primary-foreground">
          <Trophy className="size-8" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-3xl font-semibold">
          Time! You scored {score}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {answered} answered · {acc}% correct · Personal best:{" "}
          <strong>{Math.max(best, score)}</strong>
          {score >= best && score > 0 ? " — new best!" : ""}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Button size="lg" onClick={start}>
            <RotateCcw aria-hidden /> Play again
          </Button>
          <Button variant="outline" size="lg" onClick={onExit}>
            Practice hub
          </Button>
        </div>
      </div>
    );
  }
  if (!q)
    return (
      <div className="py-10 text-center text-muted-foreground">
        Preparing questions…
      </div>
    );
  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => {
            if (timerRef.current) clearInterval(timerRef.current);
            onExit();
          }}
        >
          ← Quit
        </Button>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold",
            timeLeft <= 10 ? "bg-destructive/15 text-destructive" : "bg-muted",
          )}
          role="timer"
          aria-label={`${Math.ceil(timeLeft)} seconds left`}
        >
          <Timer className="size-4" aria-hidden />
          {timeLeft.toFixed(1)}s
        </span>
        <Badge>Score {score}</Badge>
      </div>
      <div
        className="mt-2 h-3 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={Math.round(timeLeft)}
        aria-valuemax={60}
        aria-label="Time remaining"
      >
        <div
          className="h-full bg-primary transition-[width] duration-100"
          style={{ width: `${(timeLeft / 60) * 100}%` }}
        />
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={idx}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.18 }}
          className="mt-5 rounded-[1.75rem] border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          {q.kind === "fill" && q.sentence ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Choose the particle
              </p>
              <p className="mt-3 font-display text-2xl leading-snug">
                {q.sentence.split("___")[0]}
                <span className="mx-1 border-b-4 border-primary px-2 text-primary">
                  ___
                </span>
                {q.sentence.split("___")[1]}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                What does this mean?
              </p>
              <div className="mt-2 flex items-center gap-2">
                <p className="font-display text-4xl font-semibold">
                  {q.word.headword}
                </p>
                <SpeakButton text={q.word.headword} />
              </div>
            </>
          )}
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {q.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={last !== null}
                onClick={() => answer(opt)}
                className={cn(
                  "min-h-12 rounded-xl border border-border bg-background px-4 py-3 text-left text-sm font-medium transition hover:border-primary active:scale-[0.98]",
                  last !== null &&
                    opt === q.answer &&
                    "border-success bg-success/10 font-bold",
                  last === false && opt !== q.answer && "opacity-60",
                )}
              >
                {opt}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-3 min-h-6 text-sm font-semibold">
            {last === true
              ? "✓ Correct — keep going!"
              : last === false
                ? `✗ The answer was “${q.answer}”.`
                : ""}
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Builder({
  pool,
  onExit,
  recordReview,
  level,
}: {
  pool: WordEntry[];
  onExit: () => void;
  recordReview: ReturnType<typeof useStore>["recordReview"];
  level: string;
}) {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [placed, setPlaced] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));

  const phrases = useMemo(() => {
    const usable = pool.filter((w) => blankOutExample(w));
    const near = usable.filter((w) => w.cefr === level);
    const ordered = seededShuffle(near.length >= 6 ? near : usable, seed);
    return ordered.slice(0, 6);
  }, [pool, seed, level]);

  const word = phrases[round];
  const chips = useMemo(() => {
    if (!word) return [] as string[];
    const { particle } = verbAndParticle(word.headword);
    return seededShuffle(
      [
        particle,
        ...["up", "down", "off", "on", "out", "after", "for", "with"]
          .filter((p) => p !== particle)
          .slice(0, 5),
      ],
      seed + round * 31,
    );
  }, [word, seed, round]);

  const sentence = word ? blankOutExample(word) : null;

  function place(particle: string) {
    if (!word || feedback) return;
    setPlaced(particle);
    const { particle: correct } = verbAndParticle(word.headword);
    const ok = particle === correct;
    if (ok) setScore((s) => s + 1);
    recordReview(word.id, ok ? 3 : 1, ok, 4000, "builder");
    setFeedback(
      ok
        ? `Correct — “${word.headword}” means ${word.definition}.`
        : `Not quite. It is “${word.headword}”: ${word.definition}.`,
    );
  }

  function next() {
    setPlaced(null);
    setFeedback(null);
    setSelectedChip(null);
    if (round + 1 >= phrases.length) setDone(true);
    else setRound(round + 1);
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl py-8 text-center" aria-live="polite">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-accent-foreground">
          <Trophy className="size-8" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-3xl font-semibold">
          Builder complete — {score}/{phrases.length}
        </h1>
        <p className="mt-2 text-muted-foreground">
          Those particles, and the reviews they created, are now in your
          schedule.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Button
            size="lg"
            onClick={() => {
              setSeed(Math.floor(Math.random() * 1e9));
              setRound(0);
              setScore(0);
              setDone(false);
              setPlaced(null);
              setFeedback(null);
            }}
          >
            <RotateCcw aria-hidden /> New round
          </Button>
          <Button variant="outline" size="lg" onClick={onExit}>
            Practice hub
          </Button>
        </div>
      </div>
    );
  }
  if (!word || !sentence)
    return (
      <div className="py-10 text-center text-muted-foreground">
        Preparing phrases…
      </div>
    );
  const { verb } = verbAndParticle(word.headword);
  const [before, after] = sentence.split("___");

  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onExit}>
          ← Practice hub
        </Button>
        <Badge>
          Phrase {round + 1} of {phrases.length} · Score {score}
        </Badge>
      </div>
      <div className="mt-4 rounded-[1.75rem] border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Drag a particle onto the verb — or tap a chip, then tap the slot
        </p>
        <p className="mt-4 font-display text-2xl leading-snug">
          {before}
          <span
            role="button"
            tabIndex={0}
            aria-label={`Drop zone. ${placed ? `Placed particle ${placed}` : "No particle placed yet"}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const p = e.dataTransfer.getData("text/plain");
              if (p) place(p);
            }}
            onClick={() => {
              if (selectedChip) place(selectedChip);
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && selectedChip) {
                e.preventDefault();
                place(selectedChip);
              }
            }}
            className={cn(
              "mx-1 inline-grid min-w-24 place-items-center rounded-xl border-2 border-dashed px-3 py-1 text-center align-middle transition",
              placed
                ? placed === verbAndParticle(word.headword).particle
                  ? "border-success bg-success/10 text-success"
                  : "border-destructive bg-destructive/10 text-destructive"
                : "border-primary bg-primary/5 text-primary",
            )}
          >
            {placed ?? "drop here"}
          </span>
          {after}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Base verb: <strong className="text-foreground">{verb}</strong> ·
          Meaning hint: “{word.definition}”
        </p>
        <div
          className="mt-5 flex flex-wrap gap-2.5"
          aria-label="Particle chips"
        >
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              draggable={!feedback}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", chip);
                setSelectedChip(chip);
              }}
              onClick={() => {
                setSelectedChip(chip);
                if (placed) place(chip);
              }}
              aria-pressed={selectedChip === chip}
              disabled={Boolean(feedback)}
              className={cn(
                "inline-flex min-h-12 cursor-grab items-center gap-1.5 rounded-2xl border px-5 py-3 text-base font-bold shadow-sm transition hover:border-primary active:cursor-grabbing",
                selectedChip === chip
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background",
                placed === chip && "opacity-40",
              )}
            >
              <GripVertical className="size-4 opacity-60" aria-hidden />
              {chip}
            </button>
          ))}
        </div>
        <AnimatePresence>
          {feedback ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              role="status"
              aria-live="polite"
              className={cn(
                "mt-4 rounded-xl border p-4 text-sm",
                feedback.startsWith("Correct")
                  ? "border-success/40 bg-success/10"
                  : "border-warning/40 bg-warning/10",
              )}
            >
              <p className="flex items-start gap-2">
                {feedback.startsWith("Correct") ? (
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-success"
                    aria-hidden
                  />
                ) : (
                  <X
                    className="mt-0.5 size-4 shrink-0 text-warning"
                    aria-hidden
                  />
                )}
                <span>{feedback}</span>
              </p>
              <Button className="mt-3" onClick={next}>
                {round + 1 >= phrases.length ? "See result" : "Next phrase"}{" "}
                <Arrow />
              </Button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Arrow() {
  return <span aria-hidden>→</span>;
}

function DailyChallenge({
  pool,
  phrasal,
  todayKey,
  existing,
  onExit,
  recordReview,
  saveResult,
}: {
  pool: WordEntry[];
  phrasal: WordEntry[];
  todayKey: string;
  existing:
    | ReturnType<typeof useStore>["state"]["dailyResults"][number]
    | undefined;
  onExit: () => void;
  recordReview: ReturnType<typeof useStore>["recordReview"];
  saveResult: ReturnType<typeof useStore>["recordDailyResult"];
}) {
  const seed = hashString(todayKey);
  const questions = useMemo(() => {
    const pv = seededShuffle(phrasal, seed).slice(0, 3);
    const rest = seededShuffle(
      pool.filter((w) => !pv.some((p) => p.id === w.id)),
      seed + 5,
    ).slice(0, 2);
    const chosen = [...pv, ...rest];
    return chosen.map((w, i) => ({
      word: w,
      options: distractorDefinitions(w, pool),
      answer: w.definition,
      kind:
        i < 3 && w.type === "phrasal" && i % 2 === 0
          ? ("fill" as const)
          : ("meaning" as const),
      sentence: blankOutExample(w) ?? undefined,
      particle: verbAndParticle(w.headword).particle,
    }));
  }, [pool, phrasal, seed]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [practiceOnly] = useState(!!existing);
  const [savedScore, setSavedScore] = useState<number | null>(null);

  const q = questions[idx];
  const finished = savedScore !== null || (started && idx >= questions.length);

  function copyResult(text: string) {
    navigator.clipboard
      ?.writeText(text)
      .then(() => toast.success("Result copied — paste it anywhere to share."))
      .catch(() =>
        toast.error("Copy failed — select the result text manually."),
      );
  }

  async function shareResult(text: string) {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Lexgrove Daily Challenge", text });
        return;
      } catch {
        /* user cancelled */
      }
    }
    copyResult(text);
  }

  if (existing && !started) {
    const text = `I scored ${existing.score}/${existing.total} on the Lexgrove Daily Challenge (${existing.date}). Can you beat it?`;
    return (
      <div className="mx-auto max-w-xl py-8">
        <Button variant="ghost" onClick={onExit}>
          ← Practice hub
        </Button>
        <ResultCard
          date={todayKey}
          score={existing.score}
          total={existing.total}
        />
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Completed today. Come back tomorrow for a fresh set — everyone gets
          the same five questions.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button onClick={() => copyResult(text)}>
            <Copy aria-hidden /> Copy result
          </Button>
          <Button variant="secondary" onClick={() => shareResult(text)}>
            <Share2 aria-hidden /> Share
          </Button>
          <Button variant="outline" onClick={() => setStarted(true)}>
            <RotateCcw aria-hidden /> Practise again (not saved)
          </Button>
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="mx-auto max-w-xl py-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-warning text-white">
          <CalendarCheck className="size-8" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-3xl font-semibold">
          Daily Challenge — {todayKey}
        </h1>
        <p className="mt-2 text-muted-foreground">
          Five questions. Identical for every Lexgrove learner today, so scores
          are honestly comparable.{" "}
          {existing
            ? "This run is practice only and will not overwrite today’s saved result."
            : "Your result feeds your spaced-repetition schedule too."}
        </p>
        <Button size="lg" className="mt-5" onClick={() => setStarted(true)}>
          <Play aria-hidden /> Start challenge
        </Button>
        <div className="mt-3">
          <Button variant="ghost" onClick={onExit}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  if (finished && savedScore !== null) {
    const text = `I scored ${savedScore}/${questions.length} on the Lexgrove Daily Challenge (${todayKey}). Can you beat it?`;
    return (
      <div className="mx-auto max-w-xl py-8">
        <ResultCard
          date={todayKey}
          score={savedScore}
          total={questions.length}
        />
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button onClick={() => copyResult(text)}>
            <Copy aria-hidden /> Copy result
          </Button>
          <Button variant="secondary" onClick={() => shareResult(text)}>
            <Share2 aria-hidden /> Share
          </Button>
          <Button variant="outline" onClick={onExit}>
            <Home aria-hidden /> Practice hub
          </Button>
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Saved. See you tomorrow for a new set.
        </p>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="mx-auto max-w-xl py-8 text-center" aria-live="polite">
        <h1 className="font-display text-3xl font-semibold">
          Practice run complete — {score}/{questions.length}
        </h1>
        <p className="mt-2 text-muted-foreground">
          Your saved result for today stands. Tomorrow brings a new challenge.
        </p>
        <Button className="mt-4" onClick={onExit}>
          Back to practice hub
        </Button>
      </div>
    );
  }

  if (!q) return null;
  function pick(opt: string) {
    if (picked) return;
    const correctValue = q.kind === "fill" ? q.particle : q.answer;
    const ok = opt === correctValue;
    setPicked(opt);
    if (ok) setScore((s) => s + 1);
    recordReview(q.word.id, ok ? 3 : 1, ok, 5000, "daily-challenge");
    const isLast = idx + 1 >= questions.length;
    const finalScore = score + (ok ? 1 : 0);
    setTimeout(() => {
      setPicked(null);
      if (isLast) {
        if (!practiceOnly) {
          saveResult(
            todayKey,
            finalScore,
            questions.length,
            questions.map((x) => x.word.id),
          );
          setSavedScore(finalScore);
        } else {
          setIdx(questions.length);
        }
      } else setIdx(idx + 1);
    }, 900);
  }

  const options =
    q.kind === "fill"
      ? [
          q.particle,
          ...["up", "off", "on", "for", "after", "with"]
            .filter((p) => p !== q.particle)
            .slice(0, 3),
        ]
      : q.options;
  const fillOptions =
    [...new Set(options)].length === 4
      ? [...new Set(options)]
      : seededShuffle(
          [...new Set([q.particle, "up", "down", "off"])],
          seed + idx,
        );
  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onExit}>
          ← Quit
        </Button>
        <Badge>
          Daily · Q{idx + 1}/5 · {todayKey}
        </Badge>
      </div>
      <div
        className="mt-2 h-3 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={(idx / 5) * 100}
        aria-valuemax={100}
        aria-label="Daily challenge progress"
      >
        <div
          className="h-full bg-warning transition-all"
          style={{ width: `${(idx / 5) * 100}%` }}
        />
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="mt-5 rounded-[1.75rem] border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          {q.kind === "fill" && q.sentence ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Complete the phrase: {q.word.headword.split(" ")[0]} ___
              </p>
              <p className="mt-3 font-display text-2xl">
                {q.sentence.split("___")[0]}
                <span className="mx-1 border-b-4 border-warning px-2 text-warning">
                  ___
                </span>
                {q.sentence.split("___")[1]}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                What does this mean?
              </p>
              <div className="mt-2 flex items-center gap-2">
                <p className="font-display text-4xl font-semibold">
                  {q.word.headword}
                </p>
                <SpeakButton text={q.word.headword} />
              </div>
            </>
          )}
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {(q.kind === "fill" ? fillOptions : q.options).map((opt) => {
              const correctValue = q.kind === "fill" ? q.particle : q.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(picked)}
                  onClick={() => pick(opt)}
                  className={cn(
                    "min-h-12 rounded-xl border border-border bg-background px-4 py-3 text-left text-sm font-medium transition hover:border-warning active:scale-[0.98]",
                    picked &&
                      opt === correctValue &&
                      "border-success bg-success/10 font-bold",
                    picked === opt &&
                      opt !== correctValue &&
                      "border-destructive bg-destructive/10",
                  )}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          <p aria-live="polite" className="mt-3 min-h-6 text-sm font-semibold">
            {picked
              ? picked === (q.kind === "fill" ? q.particle : q.answer)
                ? "✓ Correct!"
                : `✗ Answer: ${q.kind === "fill" ? q.word.headword : q.answer}`
              : ""}
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function ResultCard({
  date,
  score,
  total,
}: {
  date: string;
  score: number;
  total: number;
}) {
  const pct = total ? Math.round((score / total) * 100) : 0;
  return (
    <div
      className="grain relative overflow-hidden rounded-[1.75rem] bg-primary p-8 text-center text-primary-foreground shadow-[var(--shadow-soft)]"
      role="img"
      aria-label={`Daily challenge result: ${score} out of ${total} on ${date}`}
    >
      <p className="relative text-xs font-bold uppercase tracking-[0.2em] opacity-80">
        Lexgrove Daily Challenge
      </p>
      <p className="relative mt-3 font-display text-6xl font-bold">
        {score}
        <span className="text-3xl opacity-75">/{total}</span>
      </p>
      <div className="relative mx-auto mt-3 h-3 max-w-xs overflow-hidden rounded-full bg-white/25">
        <div className="h-full bg-white" style={{ width: `${pct}%` }} />
      </div>
      <p className="relative mt-3 text-sm opacity-90">
        {pct >= 80
          ? "Outstanding — that is real fluency showing."
          : pct >= 60
            ? "Solid work. A few phrases to revisit tomorrow."
            : "Good effort — those tricky ones are now in your review schedule."}
      </p>
      <p className="relative mt-1 text-xs opacity-70">
        {date} · Same 5 questions for everyone today
      </p>
      <div className="relative mt-4 flex justify-center gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "size-3 rounded-full",
              i < score ? "bg-white" : "bg-white/30",
            )}
          />
        ))}
      </div>
    </div>
  );
}
