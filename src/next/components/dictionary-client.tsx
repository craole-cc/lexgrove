"use client";
import {
	ArrowLeft,
	ArrowRight,
	Clapperboard,
	ExternalLink,
	Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CefrBadge, PageHeader, SpeakButton } from "@/next/components/shared";
import { Button, buttonVariants } from "@/next/components/ui/button";
import { Badge } from "@/next/components/ui/card";
import { Input, Label, Select } from "@/next/components/ui/controls";
import { LANGUAGES, RELATED } from "@/common/content/generated";
import type { LanguageCode, WordEntry } from "@/common/content/generated/types";
import {
	findLocalEntry,
	highlightHeadword,
	liveAntonyms,
	liveExamples,
	liveSynonyms,
	type LiveDictionaryResponse,
	type LiveEntry,
	normalizeQuery,
	relatedGroups,
	twordEntryUrl,
	youglishUrl,
} from "@/next/lib/dictionary";
import { useAllWords, useStore } from "@/next/lib/store";
import { cn } from "@/next/lib/utils";

const TABS = [
	{ id: "definition", label: "Definition", stock: "bg-[#f7df95]" },
	{ id: "related", label: "Related", stock: "bg-[#c4e2d2]" },
	{ id: "examples", label: "Examples", stock: "bg-[#f3c7a6]" },
] as const;
type TabId = (typeof TABS)[number]["id"];

type LiveState =
	| { status: "idle" }
	| { status: "loading"; query: string }
	| { status: "ready"; query: string; data: LiveDictionaryResponse }
	| { status: "error"; query: string; message: string };

function HighlightedWord({
	text,
	headword,
}: {
	text: string;
	headword: string;
}) {
	return (
		<>
			{highlightHeadword(text, headword).map((seg) =>
				seg.hit ? (
					<mark
						key={`${seg.start}-${seg.text.slice(0, 20)}`}
						className="mark-hit"
					>
						{seg.text}
					</mark>
				) : (
					<span key={`${seg.start}-${seg.text.slice(0, 20)}`}>{seg.text}</span>
				),
			)}
		</>
	);
}

function MediaCard({ word }: { word: string }) {
	return (
		<div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/50 p-4">
			<div className="flex items-start gap-3">
				<Clapperboard
					aria-hidden
					className="mt-0.5 size-5 shrink-0 text-primary"
				/>
				<div>
					<p className="font-semibold">Hear it in context</p>
					<p className="text-sm text-muted-foreground">
						Real speakers using “{word}” in short video clips.
					</p>
				</div>
			</div>
			<div className="flex flex-wrap gap-2">
				<a
					href={youglishUrl(word)}
					target="_blank"
					rel="noreferrer noopener"
					className={buttonVariants({ size: "sm" })}
				>
					Watch on YouGlish <ExternalLink aria-hidden className="size-3.5" />
				</a>
				<a
					href={twordEntryUrl(word)}
					target="_blank"
					rel="noreferrer noopener"
					className={buttonVariants({ size: "sm", variant: "outline" })}
				>
					that_word entry <ExternalLink aria-hidden className="size-3.5" />
				</a>
			</div>
		</div>
	);
}

function LocalDefinition({
	word,
	lang,
	onLangChange,
}: {
	word: WordEntry;
	lang: string;
	onLangChange: (v: string) => void;
}) {
	const langMeta = LANGUAGES.find((l) => l.code === lang);
	const translation = word.translations[lang as LanguageCode];
	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 className="font-display text-4xl font-semibold tracking-tight">
						{word.headword}
					</h2>
					<p className="mt-1 text-muted-foreground">
						{word.ipa ? `${word.ipa} · ` : `/${word.headword}/ · `}
						{word.pos}
						{word.topic ? ` · ${word.topic}` : ""}
					</p>
				</div>
				<div className="flex items-center gap-2">
					<CefrBadge level={word.cefr} />
					<SpeakButton text={word.headword} />
				</div>
			</div>
			<div className="flex flex-wrap gap-2">
				<Badge>{word.pos}</Badge>
				<Badge>{word.topic}</Badge>
				{word.type === "phrasal" ? (
					<>
						<Badge>{word.separable ? "separable" : "inseparable"}</Badge>
						<Badge>{word.transitive}</Badge>
						{word.register ? <Badge>{word.register}</Badge> : null}
					</>
				) : null}
			</div>
			<p className="text-lg leading-relaxed">{word.definition}</p>
			<div>
				<Label htmlFor="dict-lang">
					Translation — {langMeta?.label ?? lang}
				</Label>
				<Select
					id="dict-lang"
					value={lang}
					onChange={(e) => onLangChange(e.target.value)}
					className="mt-1.5 max-w-xs"
				>
					{LANGUAGES.map((l) => (
						<option key={l.code} value={l.code}>
							{l.label}
						</option>
					))}
				</Select>
				{translation ? (
					<p className="mt-2 text-lg">
						<strong>{translation}</strong>{" "}
						<span className="text-sm text-muted-foreground">
							({langMeta?.label})
						</span>
					</p>
				) : (
					<p className="mt-2 text-sm text-muted-foreground">
						No {langMeta?.label.toLowerCase() ?? lang} translation for this word
						yet.
					</p>
				)}
			</div>
			{word.origin ? (
				<p className="text-sm leading-relaxed">
					<strong>Origin:</strong>{" "}
					<span className="text-muted-foreground">{word.origin}</span>
				</p>
			) : null}
			<p className="border-t border-dashed border-border pt-3 text-sm leading-relaxed text-muted-foreground">
				{word.usageNote}
			</p>
			{word.collocations.length > 0 ? (
				<div>
					<h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
						Common patterns
					</h3>
					<ul className="mt-2 flex flex-wrap gap-2">
						{word.collocations.map((c) => (
							<li
								key={c}
								className="rounded-full bg-muted px-3.5 py-1.5 text-sm"
							>
								{c}
							</li>
						))}
					</ul>
				</div>
			) : null}
		</div>
	);
}

function LiveDefinition({ entry }: { entry: LiveEntry }) {
	const phoneticText = entry.phonetics.map((p) => p.text).filter(Boolean)[0];
	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 className="font-display text-4xl font-semibold tracking-tight">
						{entry.headword}
					</h2>
					{phoneticText ? (
						<p className="mt-1 text-muted-foreground">{phoneticText}</p>
					) : null}
				</div>
				<SpeakButton text={entry.headword} />
			</div>
			{entry.senses.map((sense) => (
				<section
					key={`${sense.partOfSpeech}-${sense.definitions[0]?.text.slice(0, 32) ?? ""}`}
				>
					{sense.partOfSpeech ? (
						<h3 className="text-sm font-bold uppercase tracking-wide text-primary">
							{sense.partOfSpeech}
						</h3>
					) : null}
					<ol className="mt-2 space-y-2">
						{sense.definitions.map((d, j) => (
							<li key={d.text.slice(0, 48)} className="flex gap-3">
								<span
									aria-hidden
									className="font-display font-bold text-primary"
								>
									{j + 1}.
								</span>
								<p className="leading-relaxed">{d.text}</p>
							</li>
						))}
					</ol>
				</section>
			))}
			{entry.etymology.length > 0 ? (
				<p className="border-t border-dashed border-border pt-3 text-sm leading-relaxed text-muted-foreground">
					<strong>Etymology:</strong> {entry.etymology.join(" ")}
				</p>
			) : null}
			<p className="text-xs text-muted-foreground">
				From that_word (tword.craole.cc) · definitions from Wiktionary (CC BY-SA
				3.0) and Open English WordNet (CC BY 4.0).
			</p>
		</div>
	);
}

function RelatedPanel({
	groups,
	onLookup,
}: {
	groups: { label: string; terms: string[] }[];
	onLookup: (term: string) => void;
}) {
	if (groups.length === 0) {
		return (
			<p className="text-muted-foreground">
				No related words grouped for this entry yet.
			</p>
		);
	}
	return (
		<div className="space-y-5">
			<h3 className="font-display text-2xl font-semibold">Related words</h3>
			{groups.map((g) => (
				<section key={g.label}>
					<h4 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
						{g.label}
					</h4>
					<div className="mt-2 flex flex-wrap gap-2">
						{g.terms.map((t) => (
							<button
								key={t}
								type="button"
								onClick={() => onLookup(t)}
								className="min-h-11 rounded-full bg-[#e3f1ea] px-4 py-2 text-sm font-semibold text-[#25322f] transition hover:brightness-95 hover:underline"
							>
								{t}
							</button>
						))}
					</div>
				</section>
			))}
		</div>
	);
}

function LocalExamples({ word }: { word: WordEntry }) {
	return (
		<div>
			<h3 className="font-display text-2xl font-semibold">In context</h3>
			<ol className="mt-4 space-y-4">
				{word.examples.map((ex) => (
					<li key={ex} className="flex items-start gap-3">
						<p className="flex-1 font-display text-lg italic leading-relaxed">
							“<HighlightedWord text={ex} headword={word.headword} />”
						</p>
						<SpeakButton text={ex} label={`Listen: ${ex}`} />
					</li>
				))}
			</ol>
			<MediaCard word={word.headword} />
			<p className="mt-4">
				<Link
					href={`/library/${word.id}`}
					className="text-sm font-medium text-primary hover:underline"
				>
					Open the full Lexgrove entry ↗
				</Link>
			</p>
		</div>
	);
}

function LiveExamples({
	entry,
	source,
}: {
	entry: LiveEntry;
	source?: string;
}) {
	const examples = liveExamples(entry);
	const audioPhonetics = entry.phonetics.filter((p) => p.audio);
	return (
		<div>
			<h3 className="font-display text-2xl font-semibold">In context</h3>
			{examples.length > 0 ? (
				<ul className="mt-4 space-y-4">
					{examples.map((ex) => (
						<li key={ex} className="flex items-start gap-3">
							<p className="flex-1 font-display text-lg italic leading-relaxed">
								“<HighlightedWord text={ex} headword={entry.headword} />”
							</p>
							<SpeakButton text={ex} label={`Listen: ${ex}`} />
						</li>
					))}
				</ul>
			) : (
				<p className="mt-3 text-sm text-muted-foreground">
					No example sentences in that_word’s entry for this word yet — the
					definitions on the first tab still apply.
				</p>
			)}
			{audioPhonetics.length > 0 ? (
				<div className="mt-5 space-y-3">
					{audioPhonetics.map((p) => (
						<figure key={p.audio ?? p.text ?? "pronunciation"}>
							<figcaption className="text-sm font-medium text-muted-foreground">
								Pronunciation recording
								{p.region ? ` · ${p.region}` : ""}
								{p.text ? ` · ${p.text}` : ""}
							</figcaption>
							{/* biome-ignore lint/a11y/useMediaCaption: recordings from that_word ship without a caption track */}
							<audio
								controls
								preload="none"
								src={p.audio}
								className="mt-1 w-full"
							/>
						</figure>
					))}
				</div>
			) : null}
			<MediaCard word={entry.headword} />
			{source ? (
				<p className="mt-4 text-xs text-muted-foreground">{source}</p>
			) : null}
		</div>
	);
}

function EmptyPanel({
	words,
	onLookup,
}: {
	words: WordEntry[];
	onLookup: (term: string) => void;
}) {
	const picks = ["look after", "water"]
		.map((h) => words.find((w) => w.headword === h))
		.filter((w): w is WordEntry => Boolean(w));
	const firstIdiom = words.find((w) => w.type === "idiom");
	const tries = firstIdiom ? [...picks, firstIdiom] : picks;
	return (
		<div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
			<p className="font-display text-2xl text-muted-foreground">
				Search a word above
			</p>
			<p className="max-w-sm text-sm text-muted-foreground">
				Definitions, a thesaurus and real examples — Lexgrove’s own entries
				first, then that_word (tword.craole.cc) live for any other English word.
			</p>
			<div className="flex flex-wrap justify-center gap-2">
				{tries.map((w) => (
					<button
						key={w.id}
						type="button"
						onClick={() => onLookup(w.headword)}
						className="min-h-11 rounded-full bg-[#e3f1ea] px-4 py-2 text-sm font-semibold text-[#25322f] transition hover:brightness-95 hover:underline"
					>
						{w.headword}
					</button>
				))}
			</div>
		</div>
	);
}

function StatusPanel({ title, text }: { title: string; text?: string }) {
	return (
		<div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
			<p className="font-display text-2xl font-semibold">{title}</p>
			{text ? (
				<p className="max-w-sm text-sm text-muted-foreground">{text}</p>
			) : null}
		</div>
	);
}

export function DictionaryClient({
	initialQuery,
	initialTab = "definition",
}: {
	initialQuery: string;
	initialTab?: TabId;
}) {
	const words = useAllWords();
	const { profile } = useStore();
	const router = useRouter();
	const [input, setInput] = useState(initialQuery);
	const [tab, setTab] = useState<TabId>(initialTab);
	const [lang, setLang] = useState(profile?.nativeLanguage ?? "es");
	const [live, setLive] = useState<LiveState>({ status: "idle" });
	const abortRef = useRef<AbortController | null>(null);
	const fetchedRef = useRef<string>("");

	const term = normalizeQuery(initialQuery);
	const local = useMemo(
		() => (term ? findLocalEntry(words, term) : undefined),
		[words, term],
	);
	const localGroups = useMemo(
		() => (local ? relatedGroups(local, words, RELATED[local.id] ?? []) : []),
		[local, words],
	);

	const liveReady =
		live.status === "ready" && live.query === term ? live.data : undefined;
	const liveEntry = liveReady?.entries[0];
	const liveError =
		live.status === "error" && live.query === term ? live.message : undefined;
	const liveGroups = liveEntry
		? [
				{ label: "Synonyms", terms: liveSynonyms(liveEntry) },
				{ label: "Antonyms", terms: liveAntonyms(liveEntry) },
			].filter((g) => g.terms.length > 0)
		: [];

	type View = "empty" | "loading" | "error" | "notfound" | "local" | "live";
	const view: View = !term
		? "empty"
		: local
			? "local"
			: live.status === "loading" && live.query === term
				? "loading"
				: live.status === "error" && live.query === term
					? "error"
					: liveEntry
						? "live"
						: liveReady
							? "notfound"
							: "loading";

	useEffect(() => {
		if (!term || local || fetchedRef.current === term) return;
		fetchedRef.current = term;
		const ctrl = new AbortController();
		abortRef.current = ctrl;
		setLive({ status: "loading", query: term });
		fetch(`/api/dictionary?q=${encodeURIComponent(term)}`, {
			signal: ctrl.signal,
		})
			.then(async (res) => {
				const data = (await res.json().catch(() => null)) as
					| LiveDictionaryResponse
					| { error?: string }
					| null;
				if (!res.ok) {
					throw new Error(
						(data && "error" in data && data.error) || "That lookup failed.",
					);
				}
				return data as LiveDictionaryResponse;
			})
			.then((data) => setLive({ status: "ready", query: term, data }))
			.catch((e: unknown) => {
				if (ctrl.signal.aborted) return;
				fetchedRef.current = "";
				setLive({
					status: "error",
					query: term,
					message:
						e instanceof Error ? e.message : "Could not load that entry.",
				});
			});
		return () => ctrl.abort();
	}, [term, local]);

	function lookup(raw: string) {
		const q = normalizeQuery(raw).slice(0, 64);
		if (!q) return;
		setInput(q);
		setTab("definition");
		router.replace(`/dictionary?q=${encodeURIComponent(q)}`, {
			scroll: false,
		});
	}

	function cycleTab(dir: 1 | -1) {
		const i = TABS.findIndex((t) => t.id === tab);
		const next = TABS[(i + dir + TABS.length) % TABS.length];
		if (next) setTab(next.id);
	}

	const activeStock = TABS.find((t) => t.id === tab)?.stock ?? "bg-[#f7df95]";

	return (
		<main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
			<PageHeader
				title="Dictionary"
				subtitle="Look any word up three ways — its definition, related words, and it in context with audio and real-speaker video."
			>
				<span className="rounded-full bg-muted px-3 py-1.5 text-sm font-semibold text-muted-foreground">
					{words.length} entries in Lexgrove
				</span>
			</PageHeader>

			<form
				onSubmit={(e) => {
					e.preventDefault();
					lookup(input);
				}}
				className="flex gap-2"
			>
				<label htmlFor="dict-q" className="sr-only">
					Search for a word
				</label>
				<div className="relative flex-1">
					<Search
						aria-hidden
						className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<Input
						id="dict-q"
						list="lexgrove-headwords"
						value={input}
						onChange={(e) => setInput(e.target.value)}
						placeholder="Search a word — try “look after” or any English word"
						autoComplete="off"
						className="pl-10"
					/>
					<datalist id="lexgrove-headwords">
						{words.map((w) => (
							<option key={w.id} value={w.headword} />
						))}
					</datalist>
				</div>
				<Button type="submit" className="shrink-0">
					Search
				</Button>
			</form>
			<p className="mt-2 text-sm text-muted-foreground">
				Type to jump to a Lexgrove entry, or search any English word for a live
				that_word lookup.
			</p>

			<div className="mx-auto mt-8 w-full max-w-[620px]">
				<div
					key={term || "start"}
					className="dict-stack-in flex h-[clamp(460px,64svh,560px)] flex-col"
				>
					<div
						role="tablist"
						aria-label="Dictionary entry sections"
						className="relative z-[2] flex gap-1.5 px-2"
					>
						{TABS.map((t) => (
							<button
								key={t.id}
								type="button"
								role="tab"
								id={`dict-tab-${t.id}`}
								aria-selected={tab === t.id}
								aria-controls="dict-panel"
								onClick={() => setTab(t.id)}
								className={cn(
									"flex h-[52px] flex-1 items-center justify-center rounded-t-xl text-[15px] font-bold text-[#25322f] transition-all duration-300",
									t.stock,
									tab === t.id
										? "translate-y-0"
										: "translate-y-2.5 brightness-[.93] hover:brightness-100",
								)}
							>
								{t.label}
							</button>
						))}
					</div>
					<div
						className={cn(
							"relative -mt-2 min-h-0 flex-1 rounded-xl p-3 shadow-[0_2px_3px_rgba(60,50,20,.10),0_18px_34px_rgba(60,50,20,.16)]",
							activeStock,
						)}
					>
						<div className="flex h-full flex-col overflow-hidden rounded-[3px] border border-border bg-card">
							<div
								role="tabpanel"
								id="dict-panel"
								aria-labelledby={`dict-tab-${tab}`}
								className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-6 sm:px-8"
							>
								{view === "empty" ? (
									<EmptyPanel words={words} onLookup={lookup} />
								) : null}
								{view === "loading" ? (
									<StatusPanel
										title={`Looking up “${term}”…`}
										text="Checking that_word (tword.craole.cc) for a live entry."
									/>
								) : null}
								{view === "error" ? (
									<StatusPanel
										title="Could not load that entry"
										text={liveError}
									/>
								) : null}
								{view === "notfound" ? (
									<StatusPanel
										title={`No entry for “${term}” yet`}
										text="It is not in Lexgrove or that_word yet. Try the vocabulary library, or watch real speakers use it on YouGlish from the Examples tab."
									/>
								) : null}
								{view === "local" && local ? (
									tab === "definition" ? (
										<LocalDefinition
											word={local}
											lang={lang}
											onLangChange={setLang}
										/>
									) : tab === "related" ? (
										<RelatedPanel groups={localGroups} onLookup={lookup} />
									) : (
										<LocalExamples word={local} />
									)
								) : null}
								{view === "live" && liveEntry ? (
									tab === "definition" ? (
										<LiveDefinition entry={liveEntry} />
									) : tab === "related" ? (
										<RelatedPanel groups={liveGroups} onLookup={lookup} />
									) : (
										<LiveExamples
											entry={liveEntry}
											source={liveReady?.source}
										/>
									)
								) : null}
							</div>
						</div>
					</div>
				</div>

				<div className="mt-4 flex items-center justify-center gap-3">
					<button
						type="button"
						onClick={() => cycleTab(-1)}
						aria-label="Previous section"
						className="grid size-11 place-items-center rounded-full border border-border bg-card text-primary transition hover:bg-muted"
					>
						<ArrowLeft aria-hidden className="size-5" />
					</button>
					<span
						aria-live="polite"
						className="min-w-28 text-center text-sm font-medium capitalize text-muted-foreground"
					>
						{tab}
					</span>
					<button
						type="button"
						onClick={() => cycleTab(1)}
						aria-label="Next section"
						className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground transition hover:brightness-110"
					>
						<ArrowRight aria-hidden className="size-5" />
					</button>
				</div>
				{view === "live" && liveReady ? (
					<p className="mt-3 text-center text-xs text-muted-foreground">
						{liveReady.source}
					</p>
				) : null}
			</div>
		</main>
	);
}
