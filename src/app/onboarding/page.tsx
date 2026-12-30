"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  GraduationCap,
  Languages,
  Plane,
  Target,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/controls";
import { AuthGuard } from "@/components/nav";
import { useStore } from "@/lib/store";
import { LANGUAGES } from "@/lib/data/content";
import { onboardingSchema } from "@/lib/validation";
import type { Cefr } from "@/lib/types";
import { cn } from "@/lib/utils";

const GOALS = [
  {
    id: "exam",
    icon: GraduationCap,
    title: "Pass an exam",
    text: "IELTS, TOEFL or Cambridge — academic words and exam phrasal verbs.",
  },
  {
    id: "work",
    icon: Briefcase,
    title: "Work in English",
    text: "Meetings, emails and polite professional phrases.",
  },
  {
    id: "travel",
    icon: Plane,
    title: "Travel confidently",
    text: "Airports, hotels, directions and everyday small talk.",
  },
  {
    id: "general",
    icon: User,
    title: "General fluency",
    text: "Understand films, friends and daily life naturally.",
  },
] as const;

const LEVELS: { id: Cefr; title: string; text: string }[] = [
  {
    id: "A1",
    title: "A1 — Beginner",
    text: "I know basic words like hello, food and numbers.",
  },
  {
    id: "A2",
    title: "A2 — Elementary",
    text: "I can handle simple conversations about daily life.",
  },
  {
    id: "B1",
    title: "B1 — Intermediate",
    text: "I can travel and discuss familiar topics with some ease.",
  },
  {
    id: "B2",
    title: "B2 — Upper-intermediate",
    text: "I can work or study in English, with occasional searching for words.",
  },
  {
    id: "C1",
    title: "C1 — Advanced",
    text: "I speak fluently and want precision, nuance and idioms.",
  },
];

function OptionCard({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition hover:border-primary min-h-11",
        selected
          ? "border-primary bg-primary/10 ring-1 ring-primary"
          : "border-border bg-card",
      )}
    >
      {children}
      {selected ? (
        <Check
          className="ml-auto mt-1 size-5 shrink-0 text-primary"
          aria-hidden
        />
      ) : null}
    </button>
  );
}

function OnboardingInner() {
  const router = useRouter();
  const { profile, updateProfile } = useStore();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<"exam" | "work" | "travel" | "general">(
    profile?.goal ?? "general",
  );
  const [nativeLanguage, setNativeLanguage] = useState(
    profile?.nativeLanguage ?? "es",
  );
  const [level, setLevel] = useState<Cefr>(profile?.level ?? "A2");
  const [dailyMinutes, setDailyMinutes] = useState<5 | 10 | 20>(
    profile?.dailyMinutes ?? 10,
  );
  const [error, setError] = useState("");

  const titles = [
    "What is your goal?",
    "Which language do you speak at home?",
    "How would you describe your English now?",
    "How much time can you study each day?",
  ];
  const canContinue = step !== 0 || !!goal;

  function next() {
    setError("");
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    const parsed = onboardingSchema.safeParse({
      goal,
      nativeLanguage,
      level,
      dailyMinutes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please complete all steps.");
      return;
    }
    updateProfile({
      goal,
      nativeLanguage,
      level,
      dailyMinutes,
      onboarded: true,
    });
    toast.success("Your personal deck is ready.");
    router.push("/dashboard");
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <p className="text-sm font-semibold text-primary">Step {step + 1} of 4</p>
      <Progress
        value={((step + 1) / 4) * 100}
        className="mt-2"
        aria-label={`Onboarding progress ${step + 1} of 4`}
      />
      <h1 className="mt-6 font-display text-3xl font-semibold sm:text-4xl">
        {titles[step]}
      </h1>
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-6" aria-live="polite">
        {step === 0 ? (
          <div className="space-y-3" role="radiogroup" aria-label="Goal">
            {GOALS.map((g) => (
              <OptionCard
                key={g.id}
                selected={goal === g.id}
                onClick={() => setGoal(g.id)}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
                  <g.icon className="size-5 text-primary" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{g.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {g.text}
                  </span>
                </span>
              </OptionCard>
            ))}
          </div>
        ) : null}

        {step === 1 ? (
          <div>
            <p className="text-sm text-muted-foreground">
              We will show translations in this language on every word card. You
              can change it later in Settings.
            </p>
            <div
              className="mt-4 grid gap-3 sm:grid-cols-2"
              role="radiogroup"
              aria-label="Native language"
            >
              {LANGUAGES.map((l) => (
                <OptionCard
                  key={l.code}
                  selected={nativeLanguage === l.code}
                  onClick={() => setNativeLanguage(l.code)}
                >
                  <Languages
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    aria-hidden
                  />
                  <span className="font-medium">{l.label}</span>
                </OptionCard>
              ))}
              <OptionCard
                selected={nativeLanguage === "en"}
                onClick={() => setNativeLanguage("en")}
              >
                <Languages
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  aria-hidden
                />
                <span>
                  <span className="block font-medium">English only</span>
                  <span className="text-sm text-muted-foreground">
                    No translations — definitions in simple English
                  </span>
                </span>
              </OptionCard>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div
            className="space-y-3"
            role="radiogroup"
            aria-label="Current level"
          >
            {LEVELS.map((l) => (
              <OptionCard
                key={l.id}
                selected={level === l.id}
                onClick={() => setLevel(l.id)}
              >
                <span className="rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
                  {l.id}
                </span>
                <span>
                  <span className="block font-semibold">{l.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {l.text}
                  </span>
                </span>
              </OptionCard>
            ))}
            <p className="text-sm text-muted-foreground">
              Not sure?{" "}
              <button
                type="button"
                className="font-semibold text-primary underline"
                onClick={() => router.push("/placement")}
              >
                Take the 10-question placement test
              </button>{" "}
              — it takes about two minutes and explains your result.
            </p>
          </div>
        ) : null}

        {step === 3 ? (
          <div>
            <div
              className="grid gap-3 sm:grid-cols-3"
              role="radiogroup"
              aria-label="Daily study target"
            >
              {([5, 10, 20] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={dailyMinutes === m}
                  onClick={() => setDailyMinutes(m)}
                  className={cn(
                    "rounded-2xl border p-5 text-center transition hover:border-primary min-h-11",
                    dailyMinutes === m
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border bg-card",
                  )}
                >
                  <Target className="mx-auto size-6 text-primary" aria-hidden />
                  <span className="mt-2 block font-display text-3xl font-bold">
                    {m}
                    <span className="text-base font-normal"> min</span>
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {m === 5
                      ? "≈ 12 cards — a coffee break"
                      : m === 10
                        ? "≈ 25 cards — a bus ride"
                        : "≈ 50 cards — serious progress"}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Short daily practice beats one long weekly session. You can change
              this any time.
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-8 flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() =>
            step > 0 ? setStep(step - 1) : router.push("/dashboard")
          }
        >
          <ArrowLeft aria-hidden />
          {step > 0 ? "Back" : "Skip for now"}
        </Button>
        <Button onClick={next} disabled={!canContinue}>
          {step === 3 ? "Build my deck" : "Continue"} <ArrowRight aria-hidden />
        </Button>
      </div>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <AuthGuard>
      <OnboardingInner />
    </AuthGuard>
  );
}
