"use client";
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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AuthGuard } from "@/typescript/components/nav";
import { Button } from "@/typescript/components/ui/button";
import { Progress } from "@/typescript/components/ui/controls";
import { LANGUAGES } from "@/typescript/generated/content";
import { useStore } from "@/typescript/lib/store";
import type { Cefr } from "@/typescript/generated/content/types";
import { cn } from "@/typescript/lib/utils";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { onboardingSchema } from "@/typescript/lib/validation";

const GOALS = [
	{
		id: "exam",
		icon: GraduationCap,
		title: COPY.onboarding.goals[0].title,
		text: COPY.onboarding.goals[0].text,
	},
	{
		id: "work",
		icon: Briefcase,
		title: COPY.onboarding.goals[1].title,
		text: COPY.onboarding.goals[1].text,
	},
	{
		id: "travel",
		icon: Plane,
		title: COPY.onboarding.goals[2].title,
		text: COPY.onboarding.goals[2].text,
	},
	{
		id: "general",
		icon: User,
		title: COPY.onboarding.goals[3].title,
		text: COPY.onboarding.goals[3].text,
	},
] as const;

const LEVELS: { id: Cefr; title: string; text: string }[] = [
	{
		id: "A1",
		title: COPY.onboarding.levels[0].title,
		text: COPY.onboarding.levels[0].text,
	},
	{
		id: "A2",
		title: COPY.onboarding.levels[1].title,
		text: COPY.onboarding.levels[1].text,
	},
	{
		id: "B1",
		title: COPY.onboarding.levels[2].title,
		text: COPY.onboarding.levels[2].text,
	},
	{
		id: "B2",
		title: COPY.onboarding.levels[3].title,
		text: COPY.onboarding.levels[3].text,
	},
	{
		id: "C1",
		title: COPY.onboarding.levels[4].title,
		text: COPY.onboarding.levels[4].text,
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
		COPY.onboarding.step_goal,
		COPY.onboarding.step_language,
		COPY.onboarding.step_level,
		COPY.onboarding.step_time,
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
			setError(
				parsed.error.issues[0]?.message ?? COPY.onboarding.complete_steps,
			);
			return;
		}
		updateProfile({
			goal,
			nativeLanguage,
			level,
			dailyMinutes,
			onboarded: true,
		});
		toast.success(COPY.onboarding.ready);
		router.push("/dashboard");
	}

	return (
		<main className="mx-auto max-w-2xl px-4 py-10">
			<p className="text-sm font-semibold text-primary">
				{fill(COPY.onboarding.step_of_template, { step: step + 1 })}
			</p>
			<Progress
				value={((step + 1) / 4) * 100}
				className="mt-2"
				aria-label={fill(COPY.onboarding.progress_template, { step: step + 1 })}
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
							{COPY.onboarding.language_note}
						</p>
						<div
							className="mt-4 grid gap-3 sm:grid-cols-2"
							role="radiogroup"
							aria-label={COPY.onboarding.native_label}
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
									<span className="block font-medium">
										{COPY.onboarding.english_only}
									</span>
									<span className="text-sm text-muted-foreground">
										{COPY.onboarding.english_only_text}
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
						aria-label={COPY.onboarding.current_level}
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
								{COPY.onboarding.take_test}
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
							aria-label={COPY.onboarding.daily_target}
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
										<span className="text-base font-normal">
											{COPY.onboarding.minutes_suffix}
										</span>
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
							{COPY.onboarding.daily_note}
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
					{step > 0 ? "Back" : COPY.onboarding.skip}
				</Button>
				<Button onClick={next} disabled={!canContinue}>
					{step === 3 ? COPY.onboarding.build : "Continue"}{" "}
					<ArrowRight aria-hidden />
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
