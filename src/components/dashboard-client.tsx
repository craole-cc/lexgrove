"use client";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Flame,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useMemo } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/controls";
import { ActivityChart, MasteryChart } from "@/components/charts";
import { CefrBadge, PageHeader } from "@/components/shared";
import { OnboardingPrompt } from "@/components/nav";
import { useAllDecks, useAllWords, useStore } from "@/lib/store";
import {
  activitySeries,
  heatmapDays,
  masteryCounts,
  recommendedDeck,
  retentionRate,
} from "@/lib/stats";
import { greetingForHour } from "@/lib/streak";
import { estimateMinutes } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function DashboardClient() {
  const { profile, state, streak, studyDays } = useStore();
  const words = useAllWords();
  const decks = useAllDecks();
  const reduceMotion = useReducedMotion();
  const hour = new Date().getHours();
  const tz = profile?.timezone ?? "UTC";

  const mastery = useMemo(
    () =>
      masteryCounts(
        words.filter(
          (w) => state.wordStates[w.id] || state.knownWords.includes(w.id),
        ),
        state.wordStates,
        state.knownWords,
      ),
    [words, state.wordStates, state.knownWords],
  );
  const touched = mastery.total;
  const retention = retentionRate(state.reviews);
  const uniqueLearned = useMemo(
    () => new Set(state.reviews.map((r) => r.wordId)).size,
    [state.reviews],
  );
  const dueWords = useMemo(() => {
    const now = Date.now();
    return words.filter((w) => {
      const s = state.wordStates[w.id];
      return s && new Date(s.dueAt).getTime() <= now;
    });
  }, [words, state.wordStates]);
  const newSessionSize = profile
    ? Math.min(
        profile.dailyMinutes <= 5 ? 12 : profile.dailyMinutes <= 10 ? 22 : 40,
        40,
      )
    : 12;
  const todayCards = Math.max(
    dueWords.length,
    Math.min(newSessionSize, dueWords.length + 8),
  );
  const series = useMemo(
    () => activitySeries(state.reviews, tz, 30),
    [state.reviews, tz],
  );
  const heat = useMemo(
    () => heatmapDays(state.reviews, tz, 5),
    [state.reviews, tz],
  );
  const rec = profile
    ? recommendedDeck(decks, profile.level, profile.goal)
    : decks[0];
  const recMastered = rec
    ? rec.wordIds.filter(
        (id) =>
          masteryCounts(
            words.filter((w) => w.id === id),
            state.wordStates,
            state.knownWords,
          ).mastered > 0,
      ).length
    : 0;

  if (!profile) return null;
  const heatClass = (n: number) =>
    n === 0
      ? "bg-muted"
      : n < 5
        ? "bg-primary/25"
        : n < 15
          ? "bg-primary/50"
          : n < 30
            ? "bg-primary/75"
            : "bg-primary";

  return (
    <div>
      <OnboardingPrompt />
      <PageHeader
        title={`${greetingForHour(hour)}, ${profile.name.split(" ")[0]}`}
        subtitle={
          profile.onboarded
            ? `Level ${profile.level} · Goal: ${profile.goal} · ${profile.dailyMinutes} minutes a day. Small steps, every day.`
            : "Welcome to Lexgrove — set up your plan to personalise your deck."
        }
      >
        <CefrBadge level={profile.level} />
      </PageHeader>

      <section
        aria-labelledby="today-heading"
        className="grid gap-4 lg:grid-cols-3"
      >
        <div className="rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/15 via-card to-accent/10 p-6 shadow-[var(--shadow-soft)] lg:col-span-2">
          <h2
            id="today-heading"
            className="flex items-center gap-2 font-display text-2xl font-semibold"
          >
            <Play className="size-6 text-primary" aria-hidden /> Today’s session
          </h2>
          <p className="mt-2 text-muted-foreground">
            <strong className="text-foreground">{dueWords.length}</strong> cards
            are due now. A balanced session would be about{" "}
            <strong className="text-foreground">{todayCards} cards</strong> —
            roughly{" "}
            <strong className="text-foreground">
              {estimateMinutes(todayCards)} minutes
            </strong>
            .
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/study" className={buttonVariants({ size: "lg" })}>
              Start studying <ArrowRight aria-hidden />
            </Link>
            <Link
              href="/practice"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <Zap aria-hidden /> Quick game instead
            </Link>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Any practice you do feeds the same spaced-repetition schedule —
            nothing is wasted.
          </p>
        </div>
        <div
          className="rounded-2xl border border-border bg-card p-6 text-center shadow-[var(--shadow-soft)]"
          aria-label={`${streak} day streak`}
        >
          <motion.div
            animate={
              reduceMotion || streak === 0
                ? undefined
                : { scale: [1, 1.12, 1], rotate: [0, -3, 3, 0] }
            }
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            className="mx-auto w-fit"
          >
            <Flame className="size-14 text-primary" aria-hidden />
          </motion.div>
          <p className="mt-1 font-display text-4xl font-bold">
            {streak}
            <span className="text-lg font-normal text-muted-foreground">
              {" "}
              day{streak === 1 ? "" : "s"}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">
            {streak >= 7
              ? "A week of consistency — outstanding!"
              : streak > 0
                ? "Keep today alive with one short session."
                : "Study today to start your streak."}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Studied {studyDays.length} day{studyDays.length === 1 ? "" : "s"} in
            total
          </p>
        </div>
      </section>

      <section
        aria-labelledby="stats-heading"
        className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <h2 id="stats-heading" className="sr-only">
          Your progress at a glance
        </h2>
        {[
          {
            icon: BookOpen,
            v: uniqueLearned,
            l: "words learned (reviewed)",
            s: `${state.reviews.length} total reviews`,
          },
          {
            icon: Target,
            v: mastery.mastered,
            l: "mastered",
            s: "stability ≥ 21 days",
          },
          {
            icon: TrendingUp,
            v: retention === null ? "—" : `${retention}%`,
            l: "retention rate",
            s:
              retention === null
                ? "finish a session to measure"
                : "correct on first attempt",
          },
          {
            icon: CalendarCheck,
            v: state.sessions.length,
            l: "sessions completed",
            s: `${profile.dailyMinutes} min daily goal`,
          },
        ].map((c) => (
          <div
            key={c.l}
            className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
          >
            <c.icon className="size-5 text-primary" aria-hidden />
            <p className="mt-2 font-display text-3xl font-bold">{c.v}</p>
            <p className="text-sm font-medium">{c.l}</p>
            <p className="text-xs text-muted-foreground">{c.s}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <section
          aria-labelledby="chart-heading"
          className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-3"
        >
          <h2 id="chart-heading" className="font-display text-lg font-semibold">
            Daily study time — last 30 days
          </h2>
          <p className="text-xs text-muted-foreground">
            Bars: study minutes (orange) and cards reviewed (teal).
          </p>
          <ActivityChart data={series} />
          {state.reviews.length === 0 ? (
            <p className="rounded-xl bg-muted px-3 py-2 text-sm">
              No study yet — your first session will start this chart.{" "}
              <Link
                className="font-semibold text-primary underline"
                href="/study"
              >
                Start now
              </Link>
            </p>
          ) : null}
        </section>
        <section
          aria-labelledby="mastery-heading"
          className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-2"
        >
          <h2
            id="mastery-heading"
            className="font-display text-lg font-semibold"
          >
            Mastery distribution
          </h2>
          <p className="text-xs text-muted-foreground">
            Across the {touched} words you have started.
          </p>
          <MasteryChart
            data={[
              { name: "New", value: mastery.new },
              { name: "Learning", value: mastery.learning },
              { name: "Review", value: mastery.review },
              { name: "Mastered", value: mastery.mastered },
            ]}
          />
          <ul className="mt-1 grid grid-cols-2 gap-1 text-sm">
            <li>
              ● New: <strong>{mastery.new}</strong>
            </li>
            <li>
              ● Learning: <strong>{mastery.learning}</strong>
            </li>
            <li>
              ● Review: <strong>{mastery.review}</strong>
            </li>
            <li>
              ● Mastered: <strong>{mastery.mastered}</strong>
            </li>
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <section
          aria-labelledby="heat-heading"
          className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-3"
        >
          <h2 id="heat-heading" className="font-display text-lg font-semibold">
            Activity heatmap — last 5 weeks
          </h2>
          <p className="text-xs text-muted-foreground">
            Each square is a day. Darker means more reviews. Hover or focus a
            square for details.
          </p>
          <div
            className="mt-3 grid grid-cols-7 gap-1.5"
            role="img"
            aria-label={`Activity heatmap. ${heat.filter((d) => d.count > 0).length} active days in the last 35 days.`}
          >
            {heat.map((d) => (
              <div
                key={d.day}
                tabIndex={0}
                title={`${d.day}: ${d.count} reviews`}
                aria-label={`${d.day}: ${d.count} reviews`}
                className={cn(
                  "aspect-square rounded-md transition hover:scale-110 focus:scale-110",
                  heatClass(d.count),
                )}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Less</span>
            {[0, 3, 10, 20, 30].map((n) => (
              <span
                key={n}
                aria-hidden
                className={cn("size-3 rounded", heatClass(n))}
              />
            ))}
            <span>More</span>
          </div>
        </section>
        <section
          aria-labelledby="rec-heading"
          className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-2"
        >
          <h2
            id="rec-heading"
            className="flex items-center gap-2 font-display text-lg font-semibold"
          >
            <Sparkles className="size-5 text-primary" aria-hidden /> Recommended
            next deck
          </h2>
          {rec ? (
            <>
              <p className="mt-2 font-semibold">{rec.name}</p>
              <p className="text-sm text-muted-foreground">{rec.description}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {recMastered} of {rec.wordIds.length} mastered · chosen for
                level {profile.level} and goal “{profile.goal}”
              </p>
              <Progress
                value={
                  rec.wordIds.length
                    ? (recMastered / rec.wordIds.length) * 100
                    : 0
                }
                className="mt-2"
                aria-label="Deck progress"
              />
              <Link
                href={`/study?deck=${rec.id}`}
                className={cn(buttonVariants({ size: "sm" }), "mt-3")}
              >
                Study this deck
              </Link>
            </>
          ) : null}
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-sm font-semibold">Daily challenge</p>
            <p className="text-sm text-muted-foreground">
              5 questions, same for everyone today.
            </p>
            <Link
              href="/practice"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "mt-2",
              )}
            >
              Play today’s challenge
            </Link>
          </div>
        </section>
      </div>

      {state.myDeck.length ? (
        <section
          aria-labelledby="mydeck-heading"
          className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
        >
          <div className="flex items-center justify-between">
            <h2
              id="mydeck-heading"
              className="font-display text-lg font-semibold"
            >
              My Deck ({state.myDeck.length})
            </h2>
            <Link
              className="text-sm font-semibold text-primary hover:underline"
              href="/study?source=mydeck"
            >
              Study it →
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {state.myDeck.slice(0, 12).map((id) => {
              const w = words.find((x) => x.id === id);
              return w ? (
                <Link
                  key={id}
                  href={`/library/${id}`}
                  className="rounded-full bg-muted px-3 py-1.5 text-sm font-medium hover:bg-primary hover:text-primary-foreground"
                >
                  {w.headword}
                </Link>
              ) : null;
            })}
            {state.myDeck.length > 12 ? (
              <span className="px-2 py-1.5 text-sm text-muted-foreground">
                +{state.myDeck.length - 12} more
              </span>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
