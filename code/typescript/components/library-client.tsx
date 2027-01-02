"use client";
import {
	Bookmark,
	BookmarkCheck,
	BookOpen,
	Check,
	LayoutGrid,
	List,
	Play,
	Search,
	SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
	CefrBadge,
	EmptyState,
	Highlighted,
	PageHeader,
	SpeakButton,
} from "@/typescript/components/shared";
import { Button, buttonVariants } from "@/typescript/components/ui/button";
import { Badge } from "@/typescript/components/ui/card";
import { Input, Label, Select } from "@/typescript/components/ui/controls";
import { COLLECTIONS, LANGUAGES } from "@/typescript/generated/content";
import type { LanguageCode } from "@/typescript/generated/content/types";
import { useAllWords, useStore } from "@/typescript/lib/store";
import type { WordEntry } from "@/typescript/generated/content/types";
import { cn } from "@/typescript/lib/utils";
import { COPY, fill } from "@/typescript/lib/content/copy";

const CATEGORIES = [
	COPY.library.cat_all,
	COPY.library.cat_phrasal,
	COPY.library.cat_business,
	COPY.library.cat_travel,
	COPY.library.cat_academic,
	COPY.library.cat_idioms,
	COPY.library.cat_collocations,
] as const;

function collectionIcon() {
	return <BookOpen className="size-5" aria-hidden />;
}

interface WordCardProps {
	w: WordEntry;
	query: string;
	inCollection: boolean;
	known: boolean;
	nativeLang: string;
	langLabel: string;
	onToggleCollection: (wordId: string) => void;
	onMarkKnown: (wordId: string) => void;
	requireAuth: (next: string) => boolean;
}

function WordCard({
	w,
	query,
	inCollection,
	known,
	nativeLang,
	langLabel,
	onToggleCollection,
	onMarkKnown,
	requireAuth,
}: WordCardProps) {
	return (
		<article className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-primary/50">
			<div className="flex items-start justify-between gap-2">
				<div>
					<Link
						href={`/library/${w.id}`}
						className="font-display text-xl font-semibold hover:text-primary"
					>
						<Highlighted text={w.headword} query={query} />
					</Link>
					{w.ipa ? (
						<p className="text-sm text-muted-foreground">{w.ipa}</p>
					) : (
						<p className="text-sm text-muted-foreground">{w.pos}</p>
					)}
				</div>
				<div className="flex shrink-0 items-center gap-1.5">
					<CefrBadge level={w.cefr} />
					<SpeakButton text={w.headword} />
				</div>
			</div>
			<div className="mt-2 flex flex-wrap gap-1.5">
				<Badge>{w.pos}</Badge>
				<Badge>{w.topic}</Badge>
				{w.type === "phrasal" ? (
					<Badge className="bg-primary/10 text-primary border-primary/30">
						{w.separable ? "separable" : "inseparable"}
					</Badge>
				) : null}
			</div>
			<p className="mt-3 flex-1 text-sm leading-relaxed">
				<Highlighted text={w.definition} query={query} />
			</p>
			{w.translations[nativeLang as LanguageCode] ? (
				<p className="mt-2 text-sm">
					<span className="text-muted-foreground">{langLabel}: </span>
					<strong>{w.translations[nativeLang as LanguageCode]}</strong>
				</p>
			) : null}
			<p className="mt-2 line-clamp-2 text-sm italic text-muted-foreground">
				“{w.examples[0]}”
			</p>
			<div className="mt-4 flex flex-wrap gap-2">
				<Button
					size="sm"
					variant={inCollection ? "accent" : "secondary"}
					onClick={() => {
						if (!requireAuth(`/library/${w.id}`)) return;
						onToggleCollection(w.id);
						toast.success(
							inCollection
								? COPY.library.removed_toast
								: COPY.library.added_toast,
						);
					}}
					aria-pressed={inCollection}
				>
					{inCollection ? (
						<BookmarkCheck aria-hidden />
					) : (
						<Bookmark aria-hidden />
					)}
					{inCollection ? "In My Collection" : "Add"}
				</Button>
				<Button
					size="sm"
					variant="ghost"
					disabled={known}
					onClick={() => {
						if (!requireAuth(`/library/${w.id}`)) return;
						onMarkKnown(w.id);
						toast.success(
							fill(COPY.library.known_template, { headword: w.headword }),
						);
					}}
				>
					<Check aria-hidden />
					{known ? "Known" : "I know this"}
				</Button>
				<Link
					href={`/library/${w.id}`}
					className={cn(
						buttonVariants({ variant: "link", size: "sm" }),
						"ml-auto",
					)}
				>
					{COPY.library.details_arrow}
				</Link>
			</div>
		</article>
	);
}

export function LibraryClient({
	initialQuery = "",
}: {
	initialQuery?: string;
}) {
	const words = useAllWords();
	const { profile, state, toggleMyCollection, markKnown } = useStore();
	const router = useRouter();
	const [query, setQuery] = useState(initialQuery);
	const [category, setCategory] = useState<string>("All");
	const [collectionId, setCollectionId] = useState<string>("");
	const [cefr, setCefr] = useState<string>("all");
	const [pos, setPos] = useState<string>("all");
	const [topic, setTopic] = useState<string>("all");
	const [view, setView] = useState<"grid" | "list">("grid");
	const [showFilters, setShowFilters] = useState(false);

	const topics = useMemo(
		() => [...new Set(words.map((w) => w.topic))].sort(),
		[words],
	);
	const poses = useMemo(
		() => [...new Set(words.map((w) => w.pos))].sort(),
		[words],
	);
	const nativeLang = profile?.nativeLanguage ?? "es";
	const langLabel =
		LANGUAGES.find((l) => l.code === nativeLang)?.label ?? "your language";

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		const collection = COLLECTIONS.find((d) => d.id === collectionId);
		return words.filter((w) => {
			if (
				collection &&
				!collection.wordIds.includes(w.id) &&
				!state.customCollections.some(
					(d) => d.id === collectionId && d.wordIds.includes(w.id),
				)
			)
				return false;
			if (category === COPY.library.cat_phrasal && w.type !== "phrasal")
				return false;
			if (category === COPY.library.cat_idioms && w.type !== "idiom")
				return false;
			if (
				category === COPY.library.cat_business &&
				![
					"business",
					"work",
					"jobs",
					"money",
					"meetings",
					"professional",
				].includes(w.topic)
			)
				return false;
			if (
				category === COPY.library.cat_travel &&
				!["travel", "transport", "places"].includes(w.topic)
			)
				return false;
			if (
				category === COPY.library.cat_academic &&
				!(
					w.cefr === "C1" ||
					["academic", "linking", "thinking"].includes(w.topic)
				)
			)
				return false;
			if (
				category === COPY.library.cat_collocations &&
				![
					"daily life",
					"home",
					"daily routine",
					"food & drink",
					"family",
				].includes(w.topic) &&
				w.cefr !== "A1"
			)
				return false;
			if (cefr !== "all" && w.cefr !== cefr) return false;
			if (pos !== "all" && w.pos !== pos) return false;
			if (topic !== "all" && w.topic !== topic) return false;
			if (
				q &&
				!`${w.headword} ${w.definition} ${w.examples.join(" ")} ${w.topic}`
					.toLowerCase()
					.includes(q)
			)
				return false;
			return true;
		});
	}, [
		words,
		query,
		category,
		collectionId,
		cefr,
		pos,
		topic,
		state.customCollections,
	]);

	const activeCollection = [...COLLECTIONS, ...state.customCollections].find(
		(d) => d.id === collectionId,
	);

	function requireAuth(next: string) {
		if (!profile) {
			router.push(`/login?next=${encodeURIComponent(next)}`);
			return false;
		}
		return true;
	}

	return (
		<main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
			<PageHeader
				title={COPY.library.page_title}
				subtitle={COPY.library.page_subtitle}
			>
				{profile ? (
					<Link
						href={`/study${state.myCollection.length ? "?source=mycollection" : ""}`}
						className={buttonVariants()}
					>
						<Play aria-hidden /> Study My Collection (
						{state.myCollection.length})
					</Link>
				) : (
					<Link href="/login?next=%2Fdashboard" className={buttonVariants()}>
						{COPY.library.signin_save}
					</Link>
				)}
			</PageHeader>

			{/* Collections */}
			<section aria-labelledby="collections-heading">
				<h2
					id="collections-heading"
					className="font-display text-xl font-semibold"
				>
					{COPY.library.collections_heading}
				</h2>
				<div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-2">
					{[
						...COLLECTIONS,
						...state.customCollections.filter(
							(d) => !COLLECTIONS.some((b) => b.id === d.id),
						),
					].map((d) => {
						const active = collectionId === d.id;
						return (
							<button
								key={d.id}
								type="button"
								aria-pressed={active}
								onClick={() => setCollectionId(active ? "" : d.id)}
								className={cn(
									"min-w-56 shrink-0 rounded-2xl border p-4 text-left transition hover:border-primary min-h-11",
									active
										? "border-primary bg-primary/10 ring-1 ring-primary"
										: "border-border bg-card",
								)}
							>
								<span className="flex items-center justify-between">
									{collectionIcon()}
									<Badge>{d.wordIds.length} words</Badge>
								</span>
								<span className="mt-2 block font-semibold">{d.name}</span>
								<span className="mt-1 block text-xs text-muted-foreground">
									{d.category}
									{d.cefr && d.cefr !== "all" ? ` · ${d.cefr}` : ""}
								</span>
							</button>
						);
					})}
				</div>
				{activeCollection ? (
					<div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-muted px-4 py-3 text-sm">
						<p className="flex-1">
							<strong>{activeCollection.name}:</strong>{" "}
							{activeCollection.description}
						</p>
						<Link
							href={`/study?collection=${activeCollection.id}`}
							className={buttonVariants({ size: "sm" })}
						>
							<Play aria-hidden />
							{COPY.library.study_collection}
						</Link>
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setCollectionId("")}
						>
							{COPY.library.show_all_words}
						</Button>
					</div>
				) : null}
			</section>

			{/* Search + filters */}
			<div className="mt-6 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
				<div className="flex flex-col gap-3 sm:flex-row">
					<div className="relative flex-1">
						<Search
							className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
							aria-hidden
						/>
						<Input
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder={COPY.library.search_placeholder}
							className="pl-9"
							type="search"
							aria-label={COPY.library.search_aria}
						/>
					</div>
					<div className="flex gap-2">
						<Button
							variant="outline"
							onClick={() => setShowFilters((v) => !v)}
							aria-expanded={showFilters}
						>
							<SlidersHorizontal aria-hidden />
							{COPY.library.filters_button}
						</Button>
						<fieldset
							className="flex rounded-xl border border-border p-1"
							aria-label={COPY.library.view_mode_aria}
						>
							<Button
								size="icon"
								variant={view === "grid" ? "default" : "ghost"}
								className="size-9"
								onClick={() => setView("grid")}
								aria-label={COPY.library.grid_aria}
								aria-pressed={view === "grid"}
							>
								<LayoutGrid />
							</Button>
							<Button
								size="icon"
								variant={view === "list" ? "default" : "ghost"}
								className="size-9"
								onClick={() => setView("list")}
								aria-label={COPY.library.list_aria}
								aria-pressed={view === "list"}
							>
								<List />
							</Button>
						</fieldset>
					</div>
				</div>
				<nav
					className="no-scrollbar mt-3 flex gap-2 overflow-x-auto"
					aria-label={COPY.library.categories_aria}
				>
					{CATEGORIES.map((c) => (
						<button
							key={c}
							type="button"
							aria-pressed={category === c}
							onClick={() => {
								setCategory(c);
								setCollectionId("");
							}}
							className={cn(
								"min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition",
								category === c
									? "bg-primary text-primary-foreground"
									: "bg-muted hover:bg-muted/70",
							)}
						>
							{c}
						</button>
					))}
				</nav>
				{showFilters ? (
					<div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
						<div>
							<Label htmlFor="f-cefr">{COPY.library.cefr_label}</Label>
							<Select
								id="f-cefr"
								value={cefr}
								onChange={(e) => setCefr(e.target.value)}
							>
								<option value="all">{COPY.library.all_levels}</option>
								{["A1", "A2", "B1", "B2", "C1"].map((l) => (
									<option key={l} value={l}>
										{l}
									</option>
								))}
							</Select>
						</div>
						<div>
							<Label htmlFor="f-pos">{COPY.library.pos_label}</Label>
							<Select
								id="f-pos"
								value={pos}
								onChange={(e) => setPos(e.target.value)}
							>
								<option value="all">{COPY.library.all_pos}</option>
								{poses.map((p) => (
									<option key={p} value={p}>
										{p}
									</option>
								))}
							</Select>
						</div>
						<div>
							<Label htmlFor="f-topic">{COPY.library.topic_label}</Label>
							<Select
								id="f-topic"
								value={topic}
								onChange={(e) => setTopic(e.target.value)}
							>
								<option value="all">{COPY.library.all_topics}</option>
								{topics.map((t) => (
									<option key={t} value={t}>
										{t}
									</option>
								))}
							</Select>
						</div>
					</div>
				) : null}
			</div>

			<p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
				{filtered.length} {filtered.length === 1 ? "word" : "words"} found
				{query ? (
					<>
						{" "}
						for “<strong>{query}</strong>”
					</>
				) : null}
				{activeCollection ? (
					<>
						{" "}
						in <strong>{activeCollection.name}</strong>
					</>
				) : null}
			</p>

			{filtered.length === 0 ? (
				<div className="mt-4">
					<EmptyState
						title={COPY.library.empty_title}
						description={COPY.library.empty_body}
						actionLabel={COPY.library.empty_action}
						actionHref="/library"
					/>
				</div>
			) : view === "grid" ? (
				<div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{filtered.map((w) => (
						<WordCard
							key={w.id}
							w={w}
							query={query}
							inCollection={state.myCollection.includes(w.id)}
							known={state.knownWords.includes(w.id)}
							nativeLang={nativeLang}
							langLabel={langLabel}
							onToggleCollection={toggleMyCollection}
							onMarkKnown={markKnown}
							requireAuth={requireAuth}
						/>
					))}
				</div>
			) : (
				<ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
					{filtered.map((w) => (
						<li
							key={w.id}
							className="flex flex-wrap items-center gap-3 px-4 py-3"
						>
							<div className="min-w-0 flex-1">
								<Link
									href={`/library/${w.id}`}
									className="font-semibold hover:text-primary"
								>
									<Highlighted text={w.headword} query={query} />
								</Link>
								<p className="truncate text-sm text-muted-foreground">
									<Highlighted text={w.definition} query={query} />
									{w.translations[nativeLang as LanguageCode]
										? fill(COPY.library.translation_template, {
												lang: langLabel,
												text: w.translations[nativeLang as LanguageCode] ?? "",
											})
										: ""}
								</p>
							</div>
							<CefrBadge level={w.cefr} />
							<Badge>{w.pos}</Badge>
							<SpeakButton text={w.headword} />
							<Link
								href={`/library/${w.id}`}
								className={buttonVariants({ variant: "ghost", size: "sm" })}
							>
								{COPY.library.details}
							</Link>
						</li>
					))}
				</ul>
			)}
			<p className="mt-6 text-center text-xs text-muted-foreground">
				{fill(COPY.library.trans_before_template, { lang: langLabel })}{" "}
				<Link className="underline" href="/settings" prefetch={false}>
					{COPY.library.settings_link}
				</Link>{" "}
				{COPY.library.trans_after}
			</p>
		</main>
	);
}
