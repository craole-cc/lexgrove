"use client";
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
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Reveal, SpeakButton } from "@/typescript/components/shared";
import { Button, buttonVariants } from "@/typescript/components/ui/button";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/typescript/components/ui/controls";
import { CONTENT_COUNTS } from "@/typescript/generated/content";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { FEATURES } from "@/typescript/lib/features";
import { cn } from "@/typescript/lib/utils";

export function LandingClient() {
	const [flipped, setFlipped] = useState(false);
	const [yearly, setYearly] = useState(true);
	const [cardIndex, setCardIndex] = useState(0);
	const cards = COPY.home.demo_cards;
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
							<Sparkles className="size-3.5" aria-hidden />{" "}
							{COPY.home.hero_badge}
						</p>
						<h1 className="mt-5 font-display text-5xl font-semibold leading-[1.04] tracking-tight sm:text-6xl">
							{COPY.home.hero_title_before}
							<span className="italic text-primary">
								{COPY.home.hero_title_emphasis}
							</span>
							{COPY.home.hero_title_after}
						</h1>
						<p className="mt-5 max-w-xl text-lg text-muted-foreground">
							{COPY.home.hero_lede}
						</p>
						<div className="mt-7 flex flex-wrap gap-3">
							<Link href="/signup" className={buttonVariants({ size: "lg" })}>
								{COPY.home.hero_cta_primary} <ArrowRight aria-hidden />
							</Link>
							<Link
								href="/placement"
								prefetch={false}
								className={buttonVariants({ variant: "outline", size: "lg" })}
							>
								{COPY.home.hero_cta_secondary}
							</Link>
						</div>
						<p className="mt-4 text-sm text-muted-foreground">
							{COPY.home.hero_reassurance}
						</p>
						<dl className="mt-8 grid max-w-lg grid-cols-3 gap-4 text-center sm:text-left">
							<div>
								<dt className="text-xs uppercase tracking-wide text-muted-foreground">
									{COPY.home.stats.phrasal}
								</dt>
								<dd className="font-display text-2xl font-bold">
									{CONTENT_COUNTS.phrasal}+
								</dd>
							</div>
							<div>
								<dt className="text-xs uppercase tracking-wide text-muted-foreground">
									{COPY.home.stats.words_idioms}
								</dt>
								<dd className="font-display text-2xl font-bold">
									{CONTENT_COUNTS.vocab + CONTENT_COUNTS.idioms}+
								</dd>
							</div>
							<div>
								<dt className="text-xs uppercase tracking-wide text-muted-foreground">
									{COPY.home.stats.card_types}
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
									flipped ? COPY.home.card_back_aria : COPY.home.card_front_aria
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
										{COPY.home.card_tap_hint}
									</p>
									<SpeakButton
										text={card.front}
										label={fill(COPY.home.listen_to, { text: card.front })}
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
									<RotateCcw aria-hidden />
									{COPY.home.next_card}
								</Button>
								<span className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
									<Flame className="size-4 text-primary" aria-hidden />{" "}
									{COPY.home.live_preview}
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
						{COPY.home.how_heading}
					</h2>
					<p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
						{COPY.home.how_lede}
					</p>
				</Reveal>
				<div className="mt-10 grid gap-5 md:grid-cols-3">
					{[
						{
							n: "1",
							icon: Layers,
							title: COPY.home.steps[0].title,
							text: COPY.home.steps[0].text,
						},
						{
							n: "2",
							icon: Zap,
							title: COPY.home.steps[1].title,
							text: COPY.home.steps[1].text,
						},
						{
							n: "3",
							icon: Trophy,
							title: COPY.home.steps[2].title,
							text: COPY.home.steps[2].text,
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
							{COPY.home.method_heading}
						</h2>
						<p className="mt-3 text-muted-foreground">
							{COPY.home.method_body}
						</p>
						<ul className="mt-5 space-y-2.5 text-sm">
							{COPY.home.method_bullets.map((t) => (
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
								{ icon: Timer, ...COPY.home.method_stats[0] },
								{
									icon: Layers,
									v: fill(COPY.home.method_stats[1].v, {
										total: CONTENT_COUNTS.total,
									}),
									l: COPY.home.method_stats[1].l,
								},
								{ icon: Bot, ...COPY.home.method_stats[2] },
								{ icon: Flame, ...COPY.home.method_stats[3] },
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
						{COPY.home.features_heading}
					</h2>
				</Reveal>
				<div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
					{[
						{
							icon: Layers,
							t: COPY.home.features[0].title,
							d: COPY.home.features[0].text,
						},
						{
							icon: Zap,
							t: COPY.home.features[1].title,
							d: COPY.home.features[1].text,
						},
						{
							icon: Timer,
							t: COPY.home.features[2].title,
							d: COPY.home.features[2].text,
						},
						{
							icon: Bot,
							t: COPY.home.features[3].title,
							d: COPY.home.features[3].text,
						},
						{
							icon: Trophy,
							t: COPY.home.features[4].title,
							d: COPY.home.features[4].text,
						},
						{
							icon: Sparkles,
							t: COPY.home.features[5].title,
							d: COPY.home.features[5].text,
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
							{COPY.home.pricing_heading}
						</h2>
						<p className="mt-3 text-center text-muted-foreground">
							{COPY.home.pricing_lede}
						</p>
					</Reveal>
					<fieldset
						className="mt-6 flex items-center justify-center gap-3"
						aria-label={COPY.home.billing_aria}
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
							{COPY.home.monthly}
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
							{COPY.home.yearly}{" "}
							<span className="opacity-80">{COPY.home.yearly_badge}</span>
						</button>
					</fieldset>
					<div className="mx-auto mt-8 grid max-w-3xl gap-5 md:grid-cols-2">
						<article className="rounded-2xl border border-border bg-background p-6">
							<h3 className="font-display text-xl font-semibold">
								{COPY.home.free_name}
							</h3>
							<p className="mt-2 font-display text-4xl font-bold">
								{COPY.home.free_price}
								<span className="text-base font-normal text-muted-foreground">
									{" "}
									{COPY.home.forever}
								</span>
							</p>
							<ul className="mt-4 space-y-2 text-sm">
								{COPY.home.free_features.map((t) => (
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
								{COPY.home.free_cta}
							</Link>
						</article>
						<article className="relative rounded-2xl border-2 border-primary bg-background p-6 shadow-[var(--shadow-soft)]">
							<span className="absolute -top-3 right-4 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
								{COPY.home.pro_badge}
							</span>
							<h3 className="font-display text-xl font-semibold">
								{COPY.home.pro_name}
							</h3>
							<p className="mt-2 font-display text-4xl font-bold">
								{yearly
									? COPY.home.pro_price_yearly
									: COPY.home.pro_price_monthly}
								<span className="text-base font-normal text-muted-foreground">
									{" "}
									/month{yearly ? COPY.home.billed_yearly : ""}
								</span>
							</p>
							<ul className="mt-4 space-y-2 text-sm">
								{COPY.home.pro_features.map((t) => (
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
									? COPY.home.pro_cta_trial
									: COPY.home.pro_cta_join}
							</Link>
							{!FEATURES.billing ? (
								<p className="mt-2 text-center text-xs text-muted-foreground">
									{COPY.home.pro_note}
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
						{COPY.home.faq_heading}
					</h2>
				</Reveal>
				<Accordion type="single" collapsible className="mt-8">
					{COPY.home.faqs.map((f, i) => (
						<AccordionItem key={f.q} value={`faq-${i}`}>
							<AccordionTrigger>{f.q}</AccordionTrigger>
							<AccordionContent>{f.a}</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
			</section>

			<section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
				<Reveal>
					<div className="grain relative overflow-hidden rounded-[2rem] bg-primary px-6 py-12 text-center text-primary-foreground">
						<h2 className="relative font-display text-3xl font-semibold sm:text-4xl">
							{COPY.home.cta_heading}
						</h2>
						<p className="relative mx-auto mt-3 max-w-xl opacity-90">
							{COPY.home.cta_body}
						</p>
						<div className="relative mt-6 flex flex-wrap justify-center gap-3">
							<Link
								href="/signup"
								className={cn(
									buttonVariants({ variant: "secondary", size: "lg" }),
								)}
							>
								{COPY.home.cta_primary}
							</Link>
							<Link
								href="/library"
								className={cn(
									buttonVariants({ size: "lg" }),
									"bg-transparent ring-2 ring-primary-foreground/70 hover:bg-white/10",
								)}
							>
								{COPY.home.cta_secondary}
							</Link>
						</div>
					</div>
				</Reveal>
			</section>
		</>
	);
}
