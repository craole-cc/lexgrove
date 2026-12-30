"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/controls";
import { AuthGuard } from "@/components/nav";
import { useStore } from "@/lib/store";
import { PLACEMENT, estimateLevel, LEVEL_INFO } from "@/lib/placement";
import { cn } from "@/lib/utils";

function PlacementInner() {
  const router = useRouter();
  const { profile, updateProfile } = useStore();
  const [answers, setAnswers] = useState<number[]>(
    Array(PLACEMENT.length).fill(-1),
  );
  const [submitted, setSubmitted] = useState(false);
  const result = useMemo(() => estimateLevel(answers), [answers]);
  const doneCount = answers.filter((a) => a >= 0).length;

  function choose(i: number, opt: number) {
    if (submitted) return;
    setAnswers((prev) => prev.map((v, idx) => (idx === i ? opt : v)));
  }

  function submit() {
    if (doneCount < PLACEMENT.length) {
      toast.error("Please answer every question first.");
      return;
    }
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function saveLevel() {
    updateProfile({
      level: result.level,
      placementDone: true,
      onboarded: profile?.onboarded ?? false,
    });
    toast.success(`Level saved: ${result.level}. Your deck has been adjusted.`);
    router.push(profile?.onboarded ? "/dashboard" : "/onboarding");
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">
        Placement test
      </h1>
      <p className="mt-2 text-muted-foreground">
        10 questions from A1 to C1 — about two minutes. Answer honestly;
        guessing high only makes your deck too hard. There are no penalties
        here.
      </p>
      <Progress
        value={(doneCount / PLACEMENT.length) * 100}
        className="mt-5"
        aria-label={`${doneCount} of 10 answered`}
      />
      <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
        {doneCount} of 10 answered
      </p>

      {submitted ? (
        <section
          aria-labelledby="result-heading"
          className="mt-8 rounded-2xl border border-primary/40 bg-primary/5 p-6"
        >
          <p className="text-sm font-semibold text-primary">
            Your estimated level
          </p>
          <h2
            id="result-heading"
            className="mt-1 font-display text-5xl font-bold"
          >
            {result.level}
          </h2>
          <p className="mt-3 leading-relaxed">{LEVEL_INFO[result.level]}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            Weighted score: {Math.round(result.ratio * 100)}% of available
            points (harder questions count more). Strengths:{" "}
            {Object.entries(result.correctBySkill)
              .filter(([, v]) => v.right === v.total)
              .map(([k]) => k)
              .join(", ") || "building foundations"}
            . Focus next:{" "}
            {Object.entries(result.correctBySkill)
              .filter(([, v]) => v.right < v.total)
              .map(([k]) => k)
              .join(", ") || "harder material"}
            .
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={saveLevel}>
              Save level {result.level} & continue
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setSubmitted(false);
                setAnswers(Array(PLACEMENT.length).fill(-1));
              }}
            >
              <RotateCcw aria-hidden /> Retake test
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Your deck will now focus on {result.level} and just below — the zone
            where learning is fastest.
          </p>
        </section>
      ) : null}

      <ol className="mt-8 space-y-6">
        {PLACEMENT.map((q, i) => {
          const correct = submitted && answers[i] === q.answer;
          return (
            <li
              key={q.id}
              className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">
                  Q{i + 1}. {q.prompt}
                </h2>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                  {q.level} · {q.skill}
                </span>
              </div>
              <div
                className="mt-3 grid gap-2 sm:grid-cols-2"
                role="radiogroup"
                aria-label={`Question ${i + 1}`}
              >
                {q.options.map((opt, oi) => {
                  const selected = answers[i] === oi;
                  const isAnswer = submitted && oi === q.answer;
                  return (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={submitted}
                      onClick={() => choose(i, oi)}
                      className={cn(
                        "min-h-11 rounded-xl border px-3.5 py-2.5 text-left text-sm transition",
                        selected &&
                          !submitted &&
                          "border-primary bg-primary/10 ring-1 ring-primary",
                        submitted &&
                          isAnswer &&
                          "border-success bg-success/10 font-semibold",
                        submitted &&
                          selected &&
                          !isAnswer &&
                          "border-destructive bg-destructive/10",
                      )}
                    >
                      <span
                        className="mr-2 font-bold text-muted-foreground"
                        aria-hidden
                      >
                        {String.fromCharCode(65 + oi)}.
                      </span>
                      {opt}
                      {submitted && isAnswer ? (
                        <CheckCircle2
                          className="ml-2 inline size-4 text-success"
                          aria-hidden
                        />
                      ) : null}
                      {submitted && selected && !isAnswer ? (
                        <XCircle
                          className="ml-2 inline size-4 text-destructive"
                          aria-hidden
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {submitted ? (
                <p
                  className={cn(
                    "mt-3 rounded-xl px-3 py-2.5 text-sm leading-relaxed",
                    correct ? "bg-success/10" : "bg-warning/10",
                  )}
                  role="status"
                >
                  {correct ? "Correct. " : "Not quite. "}
                  {q.explanation}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>

      {!submitted ? (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button
            size="lg"
            onClick={submit}
            disabled={doneCount < PLACEMENT.length}
          >
            See my level <ArrowRight aria-hidden />
          </Button>
          <Link
            href="/onboarding"
            className="text-sm font-medium text-primary hover:underline"
          >
            I’d rather choose my level myself
          </Link>
        </div>
      ) : null}
    </main>
  );
}

export default function PlacementPage() {
  return (
    <AuthGuard>
      <PlacementInner />
    </AuthGuard>
  );
}
