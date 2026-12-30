"use client";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  Bot,
  Check,
  Flame,
  Layers,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/controls";
import { Reveal, SpeakButton } from "@/components/shared";
import { CONTENT_COUNTS } from "@/lib/data/content";
import { FEATURES } from "@/lib/features";
import { cn } from "@/lib/utils";

const FAQS = [
  [
    "What is spaced repetition, and why does it work?",
    "Lexgrove schedules each word for review just before you are likely to forget it. This spacing effect is one of the most replicated findings in learning science: shorter, well-timed reviews beat long cramming sessions for long-term memory.",
  ],
  [
    "Which level should I choose?",
    "Levels follow CEFR (A1–C1). If you are unsure, take the 2-minute placement test — it estimates your level and explains what each level means for your goals. You can change your level any time in Settings.",
  ],
  [
    "Do phrasal verbs really matter for exams and work?",
    "Yes. Phrasal verbs are everywhere in spoken English and in IELTS/TOEFL listening and speaking. Examiners also reward natural collocations, and Lexgrove teaches separability (put it off, not put off it) so you sound correct, not just understandable.",
  ],
  [
    "Can I study offline?",
    "Yes. Open a deck once while online and your study session is cached. In the installed app (PWA) Lexgrove also works fully offline, and your progress syncs when you are back online in Supabase mode.",
  ],
  [
    "Is there an app for my phone?",
    "Lexgrove is a Progressive Web App: open it in your phone browser and choose “Add to Home Screen”. You get a full-screen app with offline study, no app-store download needed.",
  ],
  [
    "What does Pro include, and can I cancel?",
    "Free covers the full library and core study system. Pro adds unlimited sessions, the AI Coach, advanced statistics and offline downloads. Billing is switched on with a feature flag; until then the Free plan is yours with no card required, and you can cancel any future subscription in two taps.",
  ],
];

export function LandingClient() {
  const [flipped, setFlipped] = useState(false);
  const [yearly, setYearly] = useState(true);
  const [cardIndex, setCardIndex] = useState(0);
  const cards = [
    {
      front: "look after",
      type: "Phrasal verb · A2",
      back: "to take care of someone or something",
      example: "Can you look after my dog this weekend?",
      note: "Inseparable — keep it together: look after her.",
    },
    {
      front: "come up with",
      type: "Phrasal verb · B1",
      back: "to think of an idea or solution",
      example: "She came up with a brilliant idea.",
      note: "She came up with it in seconds.",
    },
    {
      front: "put off",
      type: "Phrasal verb · A2",
      back: "to postpone to a later time",
      example: "Do not put it off until tomorrow.",
      note: "Separable — say “put it off”, not “put off it”.",
    },
  ];
  const card = cards[cardIndex];

  return (
    <>
      {/* Hero */}
      <section className="grain relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,var(--primary),transparent_55%),radial-gradient(ellipse_at_bottom_right,var(--accent),transparent_50%)] opacity-20"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-2 lg:pt-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
              <Sparkles className="size-3.5" aria-hidden /> Spaced repetition ·
              A1–C1
            </p>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.04] tracking-tight sm:text-6xl">
              Grow your <span className="italic text-primary">words</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Build vocabulary in five-minute sessions that adapt to your
              memory. English phrasal verbs, idioms and everyday words to start
              — more languages growing soon. No cramming. No forgetting
              everything next week.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className={buttonVariants({ size: "lg" })}>
                Start learning free <ArrowRight aria-hidden />
              </Link>
              <Link
                href="/placement"
                prefetch={false}
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Take the placement test
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Free forever plan · No card required · Works on your phone,
              offline
            </p>
            <dl className="mt-8 grid max-w-lg grid-cols-3 gap-4 text-center sm:text-left">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Phrasal verbs
                </dt>
                <dd className="font-display text-2xl font-bold">
                  {CONTENT_COUNTS.phrasal}+
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Words & idioms
                </dt>
                <dd className="font-display text-2xl font-bold">
                  {CONTENT_COUNTS.vocab + CONTENT_COUNTS.idioms}+
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Card types
                </dt>
                <dd className="font-display text-2xl font-bold">5</dd>
              </div>
            </dl>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24, rotate: 1 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="flip-scene"
          >
            <div className="relative mx-auto max-w-md">
              <div
                aria-hidden
                className="pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-primary/30 via-transparent to-accent/30 blur-xl"
              />
              <motion.div
                className="flip-inner relative h-80 cursor-pointer"
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 120, damping: 18 }}
                onClick={() => setFlipped((v) => !v)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setFlipped((v) => !v);
                  }
                }}
                aria-label={
                  flipped
                    ? "Card back shown. Activate to flip to front."
                    : "Card front shown. Activate to flip."
                }
              >
                <div className="flip-face absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] border border-border bg-card p-8 text-center shadow-[var(--shadow-soft)]">
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                    {card.type}
                  </span>
                  <p className="mt-5 font-display text-5xl font-semibold">
                    {card.front}
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    Tap the card (or press Space) to reveal the meaning
                  </p>
                  <SpeakButton
                    text={card.front}
                    label={`Listen to ${card.front}`}
                  />
                </div>
                <div className="flip-face flip-back absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] border border-border bg-primary p-8 text-center text-primary-foreground shadow-[var(--shadow-soft)]">
                  <p className="font-display text-3xl font-semibold">
                    {card.back}
                  </p>
                  <p className="mt-4 italic">“{card.example}”</p>
                  <p className="mt-3 max-w-xs text-sm opacity-90">
                    {card.note}
                  </p>
                </div>
              </motion.div>
              <div className="mt-4 flex items-center justify-between">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCardIndex((cardIndex + 1) % cards.length);
                    setFlipped(false);
                  }}
                >
                  <RotateCcw aria-hidden /> Next card
                </Button>
                <span className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
                  <Flame className="size-4 text-primary" aria-hidden /> Try it —
                  live preview
                </span>
                <Volume2 className="size-5 text-muted-foreground" aria-hidden />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section
        aria-labelledby="how-heading"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6"
      >
        <Reveal>
          <h2
            id="how-heading"
            className="text-center font-display text-3xl font-semibold sm:text-4xl"
          >
            How Lexgrove works
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
            Three simple steps, repeated for a few minutes a day, move words
            from “I have seen that” to “I can use that”.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              n: "1",
              icon: Layers,
              title: "Pick your deck",
              text: "Choose by goal — exams, work, travel or general English — and by level from A1 to C1. Over 580 phrases, each with audio, examples and translations in 8 languages.",
            },
            {
              n: "2",
              icon: Zap,
              title: "Study in short bursts",
              text: "Flip cards, fill the particle, build sentences, listen and type. Five card types keep your brain active, and every answer explains itself when you get it wrong.",
            },
            {
              n: "3",
              icon: Trophy,
              title: "Watch it stick",
              text: "Our FSRS scheduler revisits each word at the perfect moment. Track your streak, mastery and retention, and unlock badges as words become yours for good.",
            },
          ].map((s, i) => (
            <Reveal key={s.n} delay={i * 0.12}>
              <article className="h-full rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] transition hover:-translate-y-1">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                    <s.icon aria-hidden />
                  </span>
                  <span
                    className="font-display text-4xl font-bold text-muted/80"
                    aria-hidden
                  >
                    {s.n}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {s.text}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Credibility (feature-based, no invented testimonials) */}
      <section
        aria-labelledby="method-heading"
        className="border-y border-border bg-card/70"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <h2
              id="method-heading"
              className="font-display text-3xl font-semibold sm:text-4xl"
            >
              Built on how memory actually works
            </h2>
            <p className="mt-3 text-muted-foreground">
              Lexgrove does not rely on motivation alone. Every review time is
              calculated from your personal recall pattern, and every card type
              is chosen to strengthen a different kind of memory — recognition,
              production, listening and spelling.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm">
              {[
                "FSRS scheduling: stability-weighted intervals, not fixed rounds",
                "Immediate, specific feedback on every mistake",
                "Separability and register taught explicitly for phrasal verbs",
                "Daily goals from 5 minutes — consistency beats intensity",
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-accent"
                    aria-hidden
                  />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.15}>
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: Timer, v: "5–20 min", l: "Daily goal you choose" },
                {
                  icon: Layers,
                  v: `${CONTENT_COUNTS.total}+`,
                  l: "Phrases with audio & examples",
                },
                { icon: Bot, v: "24/7", l: "AI coach for extra practice" },
                { icon: Flame, v: "Daily", l: "Challenge — same for everyone" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="rounded-2xl border border-border bg-background p-5 text-center"
                >
                  <s.icon className="mx-auto size-6 text-primary" aria-hidden />
                  <p className="mt-2 font-display text-2xl font-bold">{s.v}</p>
                  <p className="text-xs text-muted-foreground">{s.l}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Features */}
      <section
        aria-labelledby="features-heading"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6"
      >
        <Reveal>
          <h2
            id="features-heading"
            className="text-center font-display text-3xl font-semibold sm:text-4xl"
          >
            Everything you need, nothing you don’t
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Layers,
              t: "A library that grows with you",
              d: "Phrasal verbs, business English, travel, academic words, idioms and collocations — filtered by CEFR, part of speech and topic, with instant search.",
            },
            {
              icon: Zap,
              t: "Five ways to practise",
              d: "Flip cards, fill-in-the-blank, meaning match, listen-and-type and sentence builder — mixed in every session so practice is never passive.",
            },
            {
              icon: Timer,
              t: "Speed round & builder",
              d: "Sixty seconds, as many phrasal verbs as you can. Plus a drag-and-drop particle builder. Every game feeds your spaced-repetition schedule.",
            },
            {
              icon: Bot,
              t: "AI Coach with a safety net",
              d: "Explain this word, write a sentence for my level, or get friendly correction on your own sentences. Works even without an AI key, with clear fallbacks.",
            },
            {
              icon: Trophy,
              t: "Progress you can see",
              d: "Streaks, heatmaps, 30-day charts, per-deck mastery and achievement badges — proof you are improving, especially on the days motivation dips.",
            },
            {
              icon: Sparkles,
              t: "Offline & on any device",
              d: "Install Lexgrove as an app, cache a deck, and study on the bus. Large tap targets and full keyboard support make sessions comfortable one-handed.",
            },
          ].map((f, i) => (
            <Reveal key={f.t} delay={i * 0.08}>
              <article className="h-full rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] transition hover:-translate-y-1">
                <span className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <f.icon aria-hidden />
                </span>
                <h3 className="mt-4 font-semibold">{f.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {f.d}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section
        aria-labelledby="pricing-heading"
        className="border-y border-border bg-card/70"
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <Reveal>
            <h2
              id="pricing-heading"
              className="text-center font-display text-3xl font-semibold sm:text-4xl"
            >
              Simple pricing
            </h2>
            <p className="mt-3 text-center text-muted-foreground">
              Start free. Upgrade when you want more.
            </p>
          </Reveal>
          <div
            className="mt-6 flex items-center justify-center gap-3"
            role="group"
            aria-label="Billing period"
          >
            <button
              type="button"
              onClick={() => setYearly(false)}
              aria-pressed={!yearly}
              className={cn(
                "min-h-11 rounded-full px-4 text-sm font-semibold",
                !yearly ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              aria-pressed={yearly}
              className={cn(
                "min-h-11 rounded-full px-4 text-sm font-semibold",
                yearly ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              Yearly <span className="opacity-80">−40%</span>
            </button>
          </div>
          <div className="mx-auto mt-8 grid max-w-3xl gap-5 md:grid-cols-2">
            <article className="rounded-2xl border border-border bg-background p-6">
              <h3 className="font-display text-xl font-semibold">Free</h3>
              <p className="mt-2 font-display text-4xl font-bold">
                $0
                <span className="text-base font-normal text-muted-foreground">
                  {" "}
                  forever
                </span>
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  "Full library (580+ phrases)",
                  "Spaced-repetition study, all 5 card types",
                  "Daily challenge & speed round",
                  "Progress stats and streaks",
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <Check className="size-4 text-accent" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "mt-6 w-full",
                )}
              >
                Create free account
              </Link>
            </article>
            <article className="relative rounded-2xl border-2 border-primary bg-background p-6 shadow-[var(--shadow-soft)]">
              <span className="absolute -top-3 right-4 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                Most popular
              </span>
              <h3 className="font-display text-xl font-semibold">Pro</h3>
              <p className="mt-2 font-display text-4xl font-bold">
                {yearly ? "$4.17" : "$6.99"}
                <span className="text-base font-normal text-muted-foreground">
                  {" "}
                  /month{yearly ? ", billed yearly" : ""}
                </span>
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  "Everything in Free",
                  "Unlimited AI Coach practice",
                  "Advanced statistics & exports",
                  "Offline downloads for every deck",
                  "Priority support",
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <Check className="size-4 text-accent" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
              <Link
                href={FEATURES.billing ? "/signup?plan=pro" : "/signup"}
                className={cn(buttonVariants(), "mt-6 w-full")}
              >
                {FEATURES.billing
                  ? "Start 7-day free trial"
                  : "Join free — Pro soon"}
              </Link>
              {!FEATURES.billing ? (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Payments are not switched on yet. Joining is free.
                </p>
              ) : null}
            </article>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section
        aria-labelledby="faq-heading"
        className="mx-auto max-w-3xl px-4 py-16 sm:px-6"
      >
        <Reveal>
          <h2
            id="faq-heading"
            className="text-center font-display text-3xl font-semibold sm:text-4xl"
          >
            Questions, answered
          </h2>
        </Reveal>
        <Accordion type="single" collapsible className="mt-8">
          {FAQS.map(([q, a], i) => (
            <AccordionItem key={q} value={`faq-${i}`}>
              <AccordionTrigger>{q}</AccordionTrigger>
              <AccordionContent>{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <Reveal>
          <div className="grain relative overflow-hidden rounded-[2rem] bg-primary px-6 py-12 text-center text-primary-foreground">
            <h2 className="relative font-display text-3xl font-semibold sm:text-4xl">
              Your next 5 minutes could change your English.
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl opacity-90">
              Take the placement test, get your personal deck, and review your
              first cards today.
            </p>
            <div className="relative mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "lg" }),
                )}
              >
                Start free
              </Link>
              <Link
                href="/library"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "bg-transparent ring-2 ring-primary-foreground/70 hover:bg-white/10",
                )}
              >
                Browse the library
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
