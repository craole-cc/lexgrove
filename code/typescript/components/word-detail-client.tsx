"use client";
import {
	ArrowLeft,
	Bookmark,
	BookmarkCheck,
	Bot,
	Check,
	Lightbulb,
	Play,
	RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CefrBadge, SpeakButton } from "@/typescript/components/shared";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { Button, buttonVariants } from "@/typescript/components/ui/button";
import { Badge } from "@/typescript/components/ui/card";
import { Label, Select } from "@/typescript/components/ui/controls";
import { LANGUAGES, RELATED } from "@/typescript/generated/content";
import type { LanguageCode } from "@/typescript/generated/content/types";
import { useAllWords, useStore } from "@/typescript/lib/store";
import { cn } from "@/typescript/lib/utils";

export function WordDetailClient({ id }: { id: string }) {
	const words = useAllWords();
	const word = words.find((w) => w.id === id);
	const { profile, state, toggleMyCollection, markKnown, incrementAiUsage } =
		useStore();
	const router = useRouter();
	const [lang, setLang] = useState(profile?.nativeLanguage ?? "es");
	const [aiText, setAiText] = useState("");
	const [aiLoading, setAiLoading] = useState(false);
	const [showExplain, setShowExplain] = useState(false);

	if (!word) {
		return (
			<main className="mx-auto max-w-3xl px-4 py-16 text-center">
				<h1 className="font-display text-3xl font-semibold">
					{COPY.word_detail.not_found}
				</h1>
				<p className="mt-2 text-muted-foreground">
					{COPY.word_detail.not_found_body}
				</p>
				<Link href="/library" className={cn(buttonVariants(), "mt-5")}>
					{COPY.word_detail.back_to_library}
				</Link>
			</main>
		);
	}

	const related = (RELATED[word.id] ?? [])
		.map((rid) => words.find((w) => w.id === rid))
		.filter(Boolean);
	const inCollection = state.myCollection.includes(word.id);
	const known = state.knownWords.includes(word.id);
	const ws = state.wordStates[word.id];
	const langMeta = LANGUAGES.find((l) => l.code === lang);

	function requireAuth() {
		if (!profile) {
			router.push(`/login?next=${encodeURIComponent(`/library/${word!.id}`)}`);
			return false;
		}
		return true;
	}

	async function askAi(mode: "extra-example" | "explain") {
		if (!requireAuth()) return;
		setAiLoading(true);
		try {
			const res = await fetch("/api/ai", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					mode,
					word: word!.headword,
					headword: word!.headword,
					definition: word!.definition,
					pos: word!.pos,
					examples: word!.examples,
					level: profile?.level ?? word!.cefr,
					type: word!.type,
					separable: word!.separable,
				}),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok)
				throw new Error(data.error ?? "AI is unavailable right now.");
			setAiText(data.text ?? "");
			incrementAiUsage();
			if (mode === "explain") setShowExplain(true);
		} catch (e) {
			toast.error(
				e instanceof Error ? e.message : COPY.word_detail.generate_failed,
			);
		} finally {
			setAiLoading(false);
		}
	}

	return (
		<main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
			<Link
				href="/library"
				className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
			>
				<ArrowLeft className="size-4" aria-hidden />
				{COPY.word_detail.back_to_library}
			</Link>
			<div className="mt-4">
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h1 className="font-display text-5xl font-semibold tracking-tight">
							{word.headword}
						</h1>
						<p className="mt-2 flex flex-wrap items-center gap-2 text-muted-foreground">
							{word.ipa ? (
								<span className="text-lg">{word.ipa}</span>
							) : (
								<span>/{word.headword}/</span>
							)}
							<SpeakButton text={word.headword} />
						</p>
					</div>
					<CefrBadge level={word.cefr} />
				</div>
				<div className="mt-3 flex flex-wrap gap-2">
					<Badge>{word.pos}</Badge>
					<Badge>{word.topic}</Badge>
					{word.type === "phrasal" ? (
						<>
							<Badge>{word.separable ? "separable" : "inseparable"}</Badge>
							<Badge>{word.transitive}</Badge>
							{word.register ? <Badge>{word.register}</Badge> : null}
						</>
					) : null}
					{known ? (
						<Badge className="bg-success/15 text-success border-success/30">
							<Check className="size-3" aria-hidden /> Known
						</Badge>
					) : null}
					{ws ? (
						<Badge>Due {new Date(ws.dueAt).toLocaleDateString()}</Badge>
					) : null}
				</div>
			</div>

			<section
				aria-labelledby="meaning-heading"
				className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
			>
				<h2
					id="meaning-heading"
					className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
				>
					{COPY.word_detail.meaning_heading}
				</h2>
				<p className="mt-2 font-display text-2xl leading-snug">
					{word.definition}
				</p>
				<div className="mt-4">
					<Label htmlFor="wd-lang">
						Translation — {langMeta?.label ?? lang}
					</Label>
					<Select
						id="wd-lang"
						value={lang}
						onChange={(e) => setLang(e.target.value)}
						className="mt-1.5 max-w-xs"
					>
						{LANGUAGES.map((l) => (
							<option key={l.code} value={l.code}>
								{l.label}
							</option>
						))}
					</Select>
					{word.translations[lang as LanguageCode] ? (
						<p className="mt-2 text-lg">
							<strong>{word.translations[lang as LanguageCode]}</strong>{" "}
							<span className="text-sm text-muted-foreground">
								({langMeta?.label})
							</span>
						</p>
					) : (
						<p className="mt-2 text-sm text-muted-foreground">
							We don’t have a {langMeta?.label.toLowerCase() ?? lang}{" "}
							translation for this phrase yet — translations are added word by
							word, starting with the most common. The Spanish, French, German
							and Portuguese translations are available above in the selector.
						</p>
					)}
				</div>
			</section>

			<section
				aria-labelledby="examples-heading"
				className="mt-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
			>
				<h2
					id="examples-heading"
					className="font-display text-xl font-semibold"
				>
					{COPY.word_detail.examples_heading}
				</h2>
				<ol className="mt-3 space-y-3">
					{word.examples.map((ex, i) => (
						<li
							key={ex}
							className="flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3"
						>
							<span aria-hidden className="font-display font-bold text-primary">
								{i + 1}
							</span>
							<p className="flex-1 italic">“{ex}”</p>
							<SpeakButton text={ex} label={`Listen: ${ex}`} />
						</li>
					))}
				</ol>
				{aiText && !showExplain ? (
					<div
						className="mt-4 rounded-xl border border-accent/40 bg-accent/10 p-4"
						role="status"
					>
						<p className="flex items-center gap-2 text-sm font-semibold text-accent">
							<Bot className="size-4" aria-hidden />
							{COPY.word_detail.extra_example}
						</p>
						<div className="mt-2 flex items-start gap-3">
							<p className="flex-1">“{aiText}”</p>
							<SpeakButton text={aiText} />
						</div>
						<Button
							size="sm"
							variant="ghost"
							className="mt-2"
							disabled={aiLoading}
							onClick={() => askAi("extra-example")}
						>
							<RefreshCw aria-hidden />
							{COPY.word_detail.another_one}
						</Button>
					</div>
				) : null}
			</section>

			<div className="mt-5 grid gap-5 sm:grid-cols-2">
				<section
					aria-labelledby="coll-heading"
					className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<h2 id="coll-heading" className="font-display text-lg font-semibold">
						{COPY.word_detail.patterns_heading}
					</h2>
					<ul className="mt-3 space-y-1.5 text-sm">
						{word.collocations.map((c) => (
							<li key={c} className="flex gap-2">
								<span aria-hidden className="text-primary">
									•
								</span>
								{c}
							</li>
						))}
					</ul>
				</section>
				<section
					aria-labelledby="usage-heading"
					className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<h2
						id="usage-heading"
						className="flex items-center gap-2 font-display text-lg font-semibold"
					>
						<Lightbulb className="size-5 text-warning" aria-hidden />
						{COPY.word_detail.usage_heading}
					</h2>
					<p className="mt-2 text-sm leading-relaxed text-muted-foreground">
						{word.usageNote}
					</p>
					{word.origin ? (
						<p className="mt-3 text-sm leading-relaxed">
							<strong>{COPY.word_detail.origin_label}</strong>{" "}
							<span className="text-muted-foreground">{word.origin}</span>
						</p>
					) : null}
				</section>
			</div>

			{related.length > 0 ? (
				<section
					aria-labelledby="related-heading"
					className="mt-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<h2
						id="related-heading"
						className="font-display text-lg font-semibold"
					>
						{COPY.word_detail.related_heading}
					</h2>
					<div className="mt-3 flex flex-wrap gap-2">
						{related.map((r) =>
							r ? (
								<Link
									key={r.id}
									href={`/library/${r.id}`}
									className="min-h-11 rounded-full border border-border bg-muted px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary"
								>
									{r.headword}{" "}
									<span className="text-muted-foreground">
										· {r.definition.split(";")[0]}
									</span>
								</Link>
							) : null,
						)}
					</div>
				</section>
			) : null}

			{showExplain && aiText ? (
				<div
					className="mt-5 rounded-2xl border border-accent/40 bg-accent/10 p-6"
					role="status"
				>
					<h2 className="flex items-center gap-2 font-display text-lg font-semibold">
						<Bot className="size-5 text-accent" aria-hidden />{" "}
						{COPY.word_detail.explain_cta}
						{fill(COPY.word_detail.explain_for_template, {
							level: profile?.level ?? word.cefr,
						})}
					</h2>
					<p className="mt-2 leading-relaxed">{aiText}</p>
				</div>
			) : null}

			<div className="mt-6 flex flex-wrap gap-3">
				<Button
					onClick={() => {
						if (!requireAuth()) return;
						toggleMyCollection(word.id);
						toast.success(
							inCollection
								? COPY.word_detail.removed_toast
								: COPY.word_detail.added_toast,
						);
					}}
					variant={inCollection ? "accent" : "default"}
				>
					{inCollection ? (
						<BookmarkCheck aria-hidden />
					) : (
						<Bookmark aria-hidden />
					)}
					{inCollection
						? COPY.word_detail.in_collection
						: COPY.word_detail.add_cta}
				</Button>
				<Button
					variant="secondary"
					disabled={known}
					onClick={() => {
						if (!requireAuth()) return;
						markKnown(word.id);
						toast.success(COPY.word_detail.known_toast);
					}}
				>
					<Check aria-hidden />
					{known ? COPY.word_detail.known : COPY.word_detail.mark_known}
				</Button>
				<Button
					variant="outline"
					disabled={aiLoading}
					onClick={() => askAi("explain")}
				>
					<Bot aria-hidden />
					{COPY.word_detail.explain_cta}
				</Button>
				<Button
					variant="outline"
					disabled={aiLoading}
					onClick={() => askAi("extra-example")}
				>
					<Bot aria-hidden />{" "}
					{aiLoading ? "Thinking…" : "AI example for my level"}
				</Button>
				<Link
					href={`/study?words=${word.id}`}
					className={cn(buttonVariants({ variant: "secondary" }))}
				>
					<Play aria-hidden />
					{COPY.word_detail.study_cta}
				</Link>
			</div>
		</main>
	);
}
