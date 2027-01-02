"use client";
import {
	Award,
	Download as DlIcon,
	Download,
	Lock,
	Trophy,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { toast } from "sonner";
import { ActivityChart, MasteryChart } from "@/typescript/components/charts";
import { PageHeader } from "@/typescript/components/shared";
import { Button } from "@/typescript/components/ui/button";
import { Badge } from "@/typescript/components/ui/card";
import { Progress } from "@/typescript/components/ui/controls";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { ACHIEVEMENTS, achievementById } from "@/typescript/lib/achievements";
import {
	activitySeries,
	masteryCounts,
	perCollectionMastery,
	retentionRate,
} from "@/typescript/lib/stats";
import {
	useAllCollections,
	useAllWords,
	useStore,
} from "@/typescript/lib/store";

function achievementIcon() {
	return <Trophy className="size-7" aria-hidden />;
}

export function ProgressClient() {
	const { profile, state, streak } = useStore();
	const words = useAllWords();
	const collections = useAllCollections();
	if (!profile) return null;
	const tz = profile.timezone;
	const mastery = masteryCounts(
		words.filter(
			(w) => state.wordStates[w.id] || state.knownWords.includes(w.id),
		),
		state.wordStates,
		state.knownWords,
	);
	const touched = mastery.total;
	const retention = retentionRate(state.reviews);
	const series = activitySeries(state.reviews, tz, 30);
	const perCollection = perCollectionMastery(
		[
			...collections,
			...state.customCollections.filter(
				(d) => !collections.some((b) => b.id === d.id),
			),
		],
		words,
		state.wordStates,
		state.knownWords,
	);
	const unlocked = Object.keys(state.unlockedAchievements);

	function exportCsv() {
		const rows = [
			[
				"word",
				"state",
				"stability_days",
				"difficulty",
				"reps",
				"lapses",
				"due_at",
				"known",
			],
			...words
				.filter(
					(w) => state.wordStates[w.id] || state.knownWords.includes(w.id),
				)
				.map((w) => {
					const s = state.wordStates[w.id];
					return [
						w.headword,
						s?.state ?? "new",
						String(s?.stability ?? 0),
						String(s?.difficulty ?? ""),
						String(s?.reps ?? 0),
						String(s?.lapses ?? 0),
						s?.dueAt ?? "",
						state.knownWords.includes(w.id) ? "yes" : "no",
					];
				}),
		];
		const csv = rows
			.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
			.join("\n");
		const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
		const a = document.createElement("a");
		a.href = url;
		a.download = "lexgrove-progress.csv";
		a.click();
		URL.revokeObjectURL(url);
		toast.success(COPY.progress.downloaded);
	}

	return (
		<div>
			<PageHeader
				title={COPY.progress.page_title}
				subtitle={COPY.progress.page_subtitle}
			>
				<Button variant="outline" onClick={exportCsv}>
					<Download aria-hidden /> {COPY.progress.export_csv}
				</Button>
			</PageHeader>

			<section
				aria-label={COPY.progress.headline_aria}
				className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
			>
				{[
					{ v: `${state.reviews.length}`, l: "total reviews" },
					{
						v: `${new Set(state.reviews.map((r) => r.wordId)).size}`,
						l: "unique words reviewed",
					},
					{
						v: retention === null ? "—" : `${retention}%`,
						l: "retention rate",
					},
					{ v: `${streak} days`, l: "current streak" },
				].map((s) => (
					<div
						key={s.l}
						className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
					>
						<p className="font-display text-3xl font-bold">{s.v}</p>
						<p className="text-sm text-muted-foreground">{s.l}</p>
					</div>
				))}
			</section>

			<div className="mt-4 grid gap-4 lg:grid-cols-5">
				<section
					aria-labelledby="p-chart"
					className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-3"
				>
					<h2 id="p-chart" className="font-display text-lg font-semibold">
						{COPY.progress.chart_title}
					</h2>
					<ActivityChart data={series} />
				</section>
				<section
					aria-labelledby="p-mastery"
					className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-2"
				>
					<h2 id="p-mastery" className="font-display text-lg font-semibold">
						Mastery ({touched} started)
					</h2>
					<MasteryChart
						data={[
							{ name: "New", value: mastery.new },
							{ name: "Learning", value: mastery.learning },
							{ name: "Review", value: mastery.review },
							{ name: "Mastered", value: mastery.mastered },
						]}
					/>
					<ul className="grid grid-cols-2 gap-1 text-sm">
						<li>
							{COPY.progress.legend_new} <strong>{mastery.new}</strong>
						</li>
						<li>
							{COPY.progress.legend_learning}{" "}
							<strong>{mastery.learning}</strong>
						</li>
						<li>
							{COPY.progress.legend_review} <strong>{mastery.review}</strong>
						</li>
						<li>
							{COPY.progress.legend_mastered}{" "}
							<strong>{mastery.mastered}</strong>
						</li>
					</ul>
				</section>
			</div>

			<section
				aria-labelledby="collections-heading"
				className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
			>
				<h2
					id="collections-heading"
					className="font-display text-lg font-semibold"
				>
					{COPY.progress.mastery_by_collection}
				</h2>
				<div className="mt-3 space-y-3">
					{perCollection.map(({ collection, counts, pct, total }) => (
						<div
							key={collection.id}
							className="grid items-center gap-2 sm:grid-cols-[220px_1fr_auto]"
						>
							<Link
								href={`/library`}
								className="font-medium hover:text-primary"
							>
								{collection.name}
							</Link>
							<Progress
								value={pct}
								aria-label={fill(COPY.progress.mastered_aria_template, {
									name: collection.name,
									pct,
								})}
							/>
							<span className="text-sm text-muted-foreground">
								{counts.mastered} mastered · {counts.review} review ·{" "}
								{counts.learning} learning · {total} words ({pct}%)
							</span>
						</div>
					))}
				</div>
			</section>

			<section
				aria-labelledby="ach-heading"
				className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
			>
				<h2
					id="ach-heading"
					className="flex items-center gap-2 font-display text-lg font-semibold"
				>
					<Award className="size-5 text-primary" aria-hidden /> Achievements (
					{unlocked.length}/{ACHIEVEMENTS.length})
				</h2>
				<div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{ACHIEVEMENTS.map((a) => {
						const when = state.unlockedAchievements[a.id];
						const isUnlocked = Boolean(when);
						return (
							<motion.article
								key={a.id}
								initial={isUnlocked ? { scale: 0.92, opacity: 0.6 } : undefined}
								animate={isUnlocked ? { scale: 1, opacity: 1 } : undefined}
								transition={{ type: "spring", stiffness: 160, damping: 16 }}
								className={
									isUnlocked
										? "rounded-2xl border border-primary/40 bg-primary/10 p-4"
										: "rounded-2xl border border-border bg-muted/50 p-4 opacity-70"
								}
							>
								<div className="flex items-center gap-3">
									<span
										className={
											isUnlocked
												? "grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
												: "grid size-12 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
										}
										aria-hidden
									>
										{isUnlocked ? (
											achievementIcon()
										) : (
											<Lock className="size-6" />
										)}
									</span>
									<div>
										<h3 className="font-semibold">{a.title}</h3>
										<p className="text-sm text-muted-foreground">
											{a.description}
										</p>
										{isUnlocked ? (
											<Badge className="mt-1 bg-primary text-primary-foreground border-primary">
												Unlocked {new Date(when).toLocaleDateString()}
											</Badge>
										) : (
											<Badge className="mt-1">{COPY.progress.locked}</Badge>
										)}
									</div>
								</div>
							</motion.article>
						);
					})}
				</div>
				{unlocked.length === 0 ? (
					<p className="mt-3 text-sm text-muted-foreground">
						Review your first card to unlock “First Steps”.{" "}
						<Link
							className="font-semibold text-primary underline"
							href="/study"
						>
							{COPY.progress.start_session}
						</Link>
					</p>
				) : null}
				<p className="sr-only">
					{unlocked
						.map((id) => achievementById(id)?.title)
						.filter(Boolean)
						.join(", ")}
				</p>
			</section>

			<section
				aria-labelledby="recent-heading"
				className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
			>
				<h2
					id="recent-heading"
					className="flex items-center gap-2 font-display text-lg font-semibold"
				>
					<DlIcon className="size-4 text-muted-foreground" aria-hidden />
					{COPY.progress.recent_reviews}
				</h2>
				{state.reviews.length === 0 ? (
					<p className="mt-2 text-sm text-muted-foreground">
						{COPY.progress.empty_reviews}
					</p>
				) : (
					<ul className="mt-3 divide-y divide-border">
						{[...state.reviews]
							.slice(-10)
							.reverse()
							.map((r) => {
								const w = words.find((x) => x.id === r.wordId);
								return (
									<li
										key={`${r.wordId}-${r.reviewedAt}-${r.rating}`}
										className="flex flex-wrap items-center gap-2 py-2.5 text-sm"
									>
										<span aria-hidden>{r.correct ? "✓" : "✗"}</span>
										{w ? (
											<Link
												href={`/library/${w.id}`}
												className="font-semibold hover:text-primary"
											>
												{w.headword}
											</Link>
										) : (
											<span>{r.wordId}</span>
										)}
										<span className="text-muted-foreground">
											{r.mode} · rating {r.rating}/4 ·{" "}
											{new Date(r.reviewedAt).toLocaleString()}
										</span>
									</li>
								);
							})}
					</ul>
				)}
			</section>
		</div>
	);
}
