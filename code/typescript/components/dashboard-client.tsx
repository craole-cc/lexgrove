"use client";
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
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useMemo } from "react";
import { ActivityChart, MasteryChart } from "@/typescript/components/charts";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { OnboardingPrompt } from "@/typescript/components/nav";
import { CefrBadge, PageHeader } from "@/typescript/components/shared";
import { buttonVariants } from "@/typescript/components/ui/button";
import { Progress } from "@/typescript/components/ui/controls";
import {
	activitySeries,
	heatmapDays,
	masteryCounts,
	recommendedCollection,
	retentionRate,
} from "@/typescript/lib/stats";
import {
	useAllCollections,
	useAllWords,
	useStore,
} from "@/typescript/lib/store";
import { greetingForHour } from "@/typescript/lib/streak";
import { cn, estimateMinutes } from "@/typescript/lib/utils";

export function DashboardClient() {
	const { profile, state, streak, studyDays } = useStore();
	const words = useAllWords();
	const collections = useAllCollections();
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
		? recommendedCollection(collections, profile.level, profile.goal)
		: collections[0];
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
						? fill(COPY.dashboard.summary_template, {
								level: profile.level,
								goal: profile.goal,
								minutes: profile.dailyMinutes,
							})
						: COPY.dashboard.welcome_setup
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
						<Play className="size-6 text-primary" aria-hidden />
						{COPY.dashboard.today_session}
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
							{COPY.dashboard.start_studying}
							<ArrowRight aria-hidden />
						</Link>
						<Link
							href="/practice"
							className={buttonVariants({ variant: "outline", size: "lg" })}
						>
							<Zap aria-hidden />
							{COPY.dashboard.quick_game}
						</Link>
					</div>
					<p className="mt-3 text-xs text-muted-foreground">
						{COPY.dashboard.quick_game_note}
					</p>
				</div>
				<section
					className="rounded-2xl border border-border bg-card p-6 text-center shadow-[var(--shadow-soft)]"
					aria-label={fill(COPY.dashboard.streak_template, { streak })}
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
								? COPY.dashboard.streak_keep
								: COPY.dashboard.streak_start}
					</p>
					<p className="mt-2 text-xs text-muted-foreground">
						Studied {studyDays.length} day{studyDays.length === 1 ? "" : "s"} in
						total
					</p>
				</section>
			</section>

			<section
				aria-labelledby="stats-heading"
				className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
			>
				<h2 id="stats-heading" className="sr-only">
					{COPY.dashboard.progress_glance}
				</h2>
				{[
					{
						icon: BookOpen,
						v: uniqueLearned,
						l: "words learned (reviewed)",
						s: fill(COPY.dashboard.reviews_total_template, {
							count: state.reviews.length,
						}),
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
						s: fill(COPY.dashboard.daily_goal_template, {
							minutes: profile.dailyMinutes,
						}),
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
						{COPY.dashboard.chart_title}
					</h2>
					<p className="text-xs text-muted-foreground">
						{COPY.dashboard.chart_caption_note}
					</p>
					<ActivityChart data={series} />
					{state.reviews.length === 0 ? (
						<p className="rounded-xl bg-muted px-3 py-2 text-sm">
							No study yet — your first session will start this chart.{" "}
							<Link
								className="font-semibold text-primary underline"
								href="/study"
							>
								{COPY.dashboard.start_now}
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
						{COPY.dashboard.mastery_title}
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
							{COPY.dashboard.legend_new} <strong>{mastery.new}</strong>
						</li>
						<li>
							{COPY.dashboard.legend_learning}{" "}
							<strong>{mastery.learning}</strong>
						</li>
						<li>
							{COPY.dashboard.legend_review} <strong>{mastery.review}</strong>
						</li>
						<li>
							{COPY.dashboard.legend_mastered}{" "}
							<strong>{mastery.mastered}</strong>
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
						{COPY.dashboard.heatmap_title}
					</h2>
					<p className="text-xs text-muted-foreground">
						{COPY.dashboard.heatmap_note}
					</p>
					<div
						className="mt-3 grid grid-cols-7 gap-1.5"
						role="img"
						aria-label={fill(COPY.dashboard.heatmap_aria_template, {
							count: heat.filter((d) => d.count > 0).length,
						})}
					>
						{heat.map((d) => (
							<button
								type="button"
								key={d.day}
								title={`${d.day}: ${d.count} reviews`}
								aria-label={fill(COPY.dashboard.heatmap_day_template, {
									day: d.day,
									count: d.count,
								})}
								className={cn(
									"aspect-square rounded-md transition hover:scale-110 focus:scale-110",
									heatClass(d.count),
								)}
							/>
						))}
					</div>
					<div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
						<span>{COPY.dashboard.less}</span>
						{[0, 3, 10, 20, 30].map((n) => (
							<span
								key={n}
								aria-hidden
								className={cn("size-3 rounded", heatClass(n))}
							/>
						))}
						<span>{COPY.dashboard.more}</span>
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
						<Sparkles className="size-5 text-primary" aria-hidden />
						{COPY.dashboard.recommended}
					</h2>
					{rec ? (
						<>
							<p className="mt-2 font-semibold">{rec.name}</p>
							<p className="text-sm text-muted-foreground">{rec.description}</p>
							<p className="mt-2 text-xs text-muted-foreground">
								{fill(COPY.dashboard.rec_progress_template, {
									mastered: recMastered,
									total: rec.wordIds.length,
									level: profile.level,
									goal: profile.goal,
								})}
							</p>
							<Progress
								value={
									rec.wordIds.length
										? (recMastered / rec.wordIds.length) * 100
										: 0
								}
								className="mt-2"
								aria-label={COPY.dashboard.collection_progress_aria}
							/>
							<Link
								href={`/study?collection=${rec.id}`}
								className={cn(buttonVariants({ size: "sm" }), "mt-3")}
							>
								{COPY.dashboard.study_collection}
							</Link>
						</>
					) : null}
					<div className="mt-4 border-t border-border pt-3">
						<p className="text-sm font-semibold">
							{COPY.dashboard.daily_challenge}
						</p>
						<p className="text-sm text-muted-foreground">
							{COPY.dashboard.daily_challenge_note}
						</p>
						<Link
							href="/practice"
							className={cn(
								buttonVariants({ variant: "secondary", size: "sm" }),
								"mt-2",
							)}
						>
							{COPY.dashboard.play_challenge}
						</Link>
					</div>
				</section>
			</div>

			{state.myCollection.length ? (
				<section
					aria-labelledby="mycollection-heading"
					className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
				>
					<div className="flex items-center justify-between">
						<h2
							id="mycollection-heading"
							className="font-display text-lg font-semibold"
						>
							My Collection ({state.myCollection.length})
						</h2>
						<Link
							className="text-sm font-semibold text-primary hover:underline"
							href="/study?source=mycollection"
						>
							{COPY.dashboard.study_it}
						</Link>
					</div>
					<div className="mt-3 flex flex-wrap gap-2">
						{state.myCollection.slice(0, 12).map((id) => {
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
						{state.myCollection.length > 12 ? (
							<span className="px-2 py-1.5 text-sm text-muted-foreground">
								+{state.myCollection.length - 12} more
							</span>
						) : null}
					</div>
				</section>
			) : null}
		</div>
	);
}
