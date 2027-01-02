"use client";
import {
	BookOpen,
	Check,
	Pencil,
	Plus,
	ShieldAlert,
	Trash2,
	Upload,
	Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CefrBadge, PageHeader } from "@/typescript/components/shared";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { Button } from "@/typescript/components/ui/button";
import { Badge } from "@/typescript/components/ui/card";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
	Input,
	Label,
	Select,
	Textarea,
} from "@/typescript/components/ui/controls";
import { ALL_WORDS } from "@/typescript/generated/content";
import { useStore } from "@/typescript/lib/store";
import type { Cefr, WordEntry } from "@/typescript/generated/content/types";
import { cn, slugify } from "@/typescript/lib/utils";
import { adminWordSchema, validateCsvRow } from "@/typescript/lib/validation";

interface CsvRow {
	fields: Record<string, string>;
	errors: string[];
	line: number;
}

function parseCsv(text: string): Record<string, string>[] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = "";
	let inQuotes = false;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (inQuotes) {
			if (ch === '"') {
				if (text[i + 1] === '"') {
					cell += '"';
					i++;
				} else inQuotes = false;
			} else cell += ch;
		} else if (ch === '"') inQuotes = true;
		else if (ch === ",") {
			row.push(cell);
			cell = "";
		} else if (ch === "\n") {
			row.push(cell);
			rows.push(row);
			row = [];
			cell = "";
		} else if (ch !== "\r") cell += ch;
	}
	if (cell || row.length) {
		row.push(cell);
		rows.push(row);
	}
	const clean = rows.filter((r) => r.some((c) => c.trim()));
	if (!clean.length) return [];
	const headers = clean[0].map((h) => h.trim().toLowerCase());
	return clean
		.slice(1)
		.map((r) =>
			Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])),
		);
}

const emptyForm = {
	headword: "",
	type: "phrasal" as WordEntry["type"],
	ipa: "",
	pos: "phrasal verb",
	definition: "",
	cefr: "B1" as Cefr,
	topic: "general",
	example: "",
	published: true,
};

export function AdminClient() {
	const {
		profile,
		state,
		signInDemo,
		addCustomWord,
		updateCustomWord,
		deleteWord,
		addCustomCollection,
	} = useStore();
	const [search, setSearch] = useState("");
	const [form, setForm] = useState({ ...emptyForm });
	const [editingId, setEditingId] = useState<string | null>(null);
	const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
	const [deleteTarget, setDeleteTarget] = useState<WordEntry | null>(null);
	const [csvText, setCsvText] = useState("");
	const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
	const [collectionName, setCollectionName] = useState("");
	const [collectionDesc, setCollectionDesc] = useState("");
	const [collectionCategory, setCollectionCategory] = useState<string>(
		COPY.admin.cat_phrasal,
	);
	const [collectionSearch, setCollectionSearch] = useState("");
	const [collectionWordIds, setCollectionWordIds] = useState<string[]>([]);

	const adminWords = useMemo(() => {
		const custom = new Map(state.customWords.map((w) => [w.id, w]));
		const base = ALL_WORDS.filter(
			(w) => !state.deletedWords.includes(w.id),
		).map((w) => custom.get(w.id) ?? w);
		const extra = state.customWords.filter(
			(w) => !ALL_WORDS.some((b) => b.id === w.id),
		);
		return [...base, ...extra];
	}, [state.customWords, state.deletedWords]);

	const filtered = useMemo(() => {
		const q = search.trim().toLowerCase();
		const list = q
			? adminWords.filter((w) =>
					`${w.headword} ${w.definition} ${w.topic}`.toLowerCase().includes(q),
				)
			: adminWords;
		return list.slice(0, 60);
	}, [adminWords, search]);

	const mostMissed = useMemo(() => {
		const counts = new Map<string, number>();
		for (const r of state.reviews)
			if (!r.correct) counts.set(r.wordId, (counts.get(r.wordId) ?? 0) + 1);
		return [...counts.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 5)
			.map(([id, n]) => ({ word: adminWords.find((w) => w.id === id), n }));
	}, [state.reviews, adminWords]);

	const reviewsToday = useMemo(() => {
		const today = new Date().toISOString().slice(0, 10);
		return state.reviews.filter((r) => r.reviewedAt.slice(0, 10) === today)
			.length;
	}, [state.reviews]);

	if (!profile) return null;

	if (profile.role !== "admin") {
		return (
			<div className="mx-auto max-w-xl py-10 text-center">
				<ShieldAlert className="mx-auto size-12 text-warning" aria-hidden />
				<h1 className="mt-3 font-display text-3xl font-semibold">
					{COPY.admin.admins_only}
				</h1>
				<p className="mt-2 text-muted-foreground">
					The admin area is protected by role (Supabase{" "}
					<code>{COPY.admin.role_note}</code> + Row Level Security in hosted
					mode). Your account ({profile.email}) is a learner account.
				</p>
				<Button
					className="mt-5"
					onClick={() => {
						signInDemo("Demo Admin", "admin@lexgrove.demo", "admin");
						document.cookie =
							"lg-role=admin; path=/; max-age=2592000; samesite=lax";
						toast.success(COPY.admin.demo_signed);
					}}
				>
					{COPY.admin.demo_continue}
				</Button>
			</div>
		);
	}

	function saveWord(e: React.FormEvent) {
		e.preventDefault();
		const parsed = adminWordSchema.safeParse(form);
		if (!parsed.success) {
			setFieldErrors(
				Object.fromEntries(
					parsed.error.issues.map((i) => [
						String(i.path[0] ?? "headword"),
						i.message,
					]),
				),
			);
			toast.error(COPY.admin.fix_fields);
			return;
		}
		setFieldErrors({});
		const d = parsed.data;
		const existing = editingId
			? adminWords.find((w) => w.id === editingId)
			: undefined;
		const id =
			editingId ??
			slugify(d.headword) +
				(adminWords.some((w) => w.id === slugify(d.headword))
					? `-${Date.now().toString().slice(-5)}`
					: "");
		const word: WordEntry = {
			id,
			headword: d.headword,
			type: d.type,
			ipa: d.ipa || undefined,
			pos: d.pos,
			definition: d.definition,
			cefr: d.cefr,
			topic: d.topic,
			isPhrasal: d.type === "phrasal",
			separable: existing?.separable,
			transitive: existing?.transitive,
			register: existing?.register,
			examples: [
				d.example,
				...(existing?.examples?.filter((x) => x !== d.example) ?? []),
			].slice(0, 2),
			collocations: existing?.collocations ?? [d.headword],
			usageNote: existing?.usageNote ?? COPY.admin.default_usage_note,
			synonyms: existing?.synonyms ?? [],
			origin: existing?.origin,
			published: d.published,
			translations: existing?.translations ?? {},
		};
		if (editingId) updateCustomWord(word);
		else addCustomWord(word);
		toast.success(
			editingId
				? fill(COPY.admin.updated_template, {
						headword: word.headword,
						state: word.published ? "" : COPY.admin.unpublished_suffix,
					})
				: fill(COPY.admin.created_template, { headword: word.headword }),
		);
		setEditingId(null);
		setForm({ ...emptyForm });
	}

	function editWord(w: WordEntry) {
		setEditingId(w.id);
		setForm({
			headword: w.headword,
			type: w.type,
			ipa: w.ipa ?? "",
			pos: w.pos,
			definition: w.definition,
			cefr: w.cefr,
			topic: w.topic,
			example: w.examples[0] ?? "",
			published: w.published,
		});
		document
			.getElementById("admin-word-form")
			?.scrollIntoView({ behavior: "smooth" });
	}

	function previewCsv(text: string) {
		setCsvText(text);
		const parsed = parseCsv(text).map((r, i) => ({
			fields: r,
			line: i + 2,
			errors: validateCsvRow(r),
		}));
		setCsvRows(parsed);
		if (!parsed.length) toast.error(COPY.admin.csv_empty);
	}

	function commitCsv() {
		const valid = csvRows.filter((r) => r.errors.length === 0);
		if (!valid.length) {
			toast.error(COPY.admin.csv_no_valid);
			return;
		}
		let added = 0;
		for (const row of valid) {
			const r = row.fields;
			const headword = r.headword.trim();
			const id =
				slugify(headword) + `-${Date.now().toString().slice(-4)}${added}`;
			addCustomWord({
				id,
				headword,
				type: (r.type === "idiom" || r.type === "vocab"
					? r.type
					: headword.includes(" ")
						? "phrasal"
						: "vocab") as WordEntry["type"],
				ipa: r.ipa || undefined,
				pos: r.pos || (headword.includes(" ") ? "phrasal verb" : "noun"),
				definition: r.definition.trim(),
				cefr: ["A1", "A2", "B1", "B2", "C1"].includes(
					(r.cefr ?? "").toUpperCase(),
				)
					? ((r.cefr ?? "").toUpperCase() as Cefr)
					: "B1",
				topic: r.topic || "general",
				isPhrasal: headword.includes(" "),
				examples: [
					r.example || fill(COPY.admin.csv_example_template, { headword }),
				],
				collocations: [headword],
				usageNote: COPY.admin.csv_usage_note,
				synonyms: [],
				published: true,
				translations: {},
			});
			added++;
		}
		toast.success(
			added === 1
				? fill(COPY.admin.imported_one_template, {
						skipped: csvRows.length - added,
					})
				: fill(COPY.admin.imported_many_template, {
						added,
						skipped: csvRows.length - added,
					}),
		);
		setCsvRows([]);
		setCsvText("");
	}

	function saveCollection(e: React.FormEvent) {
		e.preventDefault();
		if (collectionName.trim().length < 2) {
			toast.error(COPY.admin.name_required);
			return;
		}
		if (!collectionWordIds.length) {
			toast.error(COPY.admin.words_required);
			return;
		}
		addCustomCollection({
			id: `custom-${slugify(collectionName)}-${Date.now().toString().slice(-4)}`,
			name: collectionName.trim(),
			description: collectionDesc.trim() || COPY.admin.default_desc,
			category: collectionCategory,
			wordIds: collectionWordIds,
			icon: "BookOpen",
		});
		toast.success(
			fill(COPY.admin.collection_created_template, {
				name: collectionName.trim(),
				count: collectionWordIds.length,
			}),
		);
		setCollectionName("");
		setCollectionDesc("");
		setCollectionWordIds([]);
	}

	const collectionHits = collectionSearch.trim()
		? adminWords
				.filter((w) =>
					w.headword.toLowerCase().includes(collectionSearch.toLowerCase()),
				)
				.slice(0, 6)
		: [];

	return (
		<div>
			<PageHeader
				title={COPY.admin.meta_title}
				subtitle={COPY.admin.page_subtitle}
			/>

			<section
				aria-label={COPY.admin.analytics_aria}
				className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
			>
				{[
					{
						icon: BookOpen,
						v: adminWords.length,
						l: "words in library",
						s: fill(COPY.admin.added_here_template, {
							count: state.customWords.length,
						}),
					},
					{
						icon: Users,
						v: "1 (demo)",
						l: "active users",
						s: "aggregated in hosted mode",
					},
					{
						icon: Check,
						v: reviewsToday,
						l: "reviews today (this device)",
						s: `${state.reviews.length} total`,
					},
					{
						icon: ShieldAlert,
						v: mostMissed.length ? (mostMissed[0]?.word?.headword ?? "—") : "—",
						l: "most-missed phrase",
						s: mostMissed.length
							? `${mostMissed[0].n} misses`
							: "no misses logged yet",
					},
				].map((c) => (
					<div
						key={c.l}
						className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
					>
						<c.icon className="size-5 text-primary" aria-hidden />
						<p
							className="mt-2 truncate font-display text-2xl font-bold"
							title={String(c.v)}
						>
							{c.v}
						</p>
						<p className="text-sm font-medium">{c.l}</p>
						<p className="text-xs text-muted-foreground">{c.s}</p>
					</div>
				))}
			</section>

			{mostMissed.length ? (
				<section
					aria-labelledby="missed-heading"
					className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
				>
					<h2
						id="missed-heading"
						className="font-display text-lg font-semibold"
					>
						{COPY.admin.most_missed}
					</h2>
					<ul className="mt-2 flex flex-wrap gap-2">
						{mostMissed.map(({ word, n }) =>
							word ? (
								<Badge key={word.id} className="px-3 py-1.5 text-sm">
									{word.headword} · {n}×
								</Badge>
							) : null,
						)}
					</ul>
				</section>
			) : null}

			<div className="mt-4 grid gap-4 lg:grid-cols-2">
				<section
					id="admin-word-form"
					aria-labelledby="wordform-heading"
					className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<h2
						id="wordform-heading"
						className="font-display text-xl font-semibold"
					>
						{editingId ? "Edit word" : COPY.admin.create_word}
					</h2>
					<form onSubmit={saveWord} noValidate className="mt-4 space-y-3">
						<div className="grid gap-3 sm:grid-cols-2">
							<div>
								<Label htmlFor="aw-head">{COPY.admin.field_headword}</Label>
								<Input
									id="aw-head"
									value={form.headword}
									onChange={(e) =>
										setForm({ ...form, headword: e.target.value })
									}
									aria-invalid={Boolean(fieldErrors.headword)}
								/>
								{fieldErrors.headword ? (
									<p className="mt-1 text-sm text-destructive">
										{fieldErrors.headword}
									</p>
								) : null}
							</div>
							<div>
								<Label htmlFor="aw-type">{COPY.admin.field_type}</Label>
								<Select
									id="aw-type"
									value={form.type}
									onChange={(e) =>
										setForm({
											...form,
											type: e.target.value as WordEntry["type"],
											pos:
												e.target.value === "phrasal"
													? "phrasal verb"
													: form.pos,
										})
									}
								>
									<option value="phrasal">{COPY.admin.type_phrasal}</option>
									<option value="vocab">{COPY.admin.type_vocab}</option>
									<option value="idiom">{COPY.admin.type_idiom}</option>
								</Select>
							</div>
							<div>
								<Label htmlFor="aw-pos">{COPY.admin.field_pos}</Label>
								<Input
									id="aw-pos"
									value={form.pos}
									onChange={(e) => setForm({ ...form, pos: e.target.value })}
								/>
							</div>
							<div>
								<Label htmlFor="aw-ipa">{COPY.admin.field_ipa}</Label>
								<Input
									id="aw-ipa"
									value={form.ipa}
									onChange={(e) => setForm({ ...form, ipa: e.target.value })}
									placeholder={COPY.admin.ipa_placeholder}
								/>
							</div>
							<div>
								<Label htmlFor="aw-cefr">{COPY.admin.field_cefr}</Label>
								<Select
									id="aw-cefr"
									value={form.cefr}
									onChange={(e) =>
										setForm({ ...form, cefr: e.target.value as Cefr })
									}
								>
									{["A1", "A2", "B1", "B2", "C1"].map((l) => (
										<option key={l}>{l}</option>
									))}
								</Select>
							</div>
							<div>
								<Label htmlFor="aw-topic">{COPY.admin.field_topic}</Label>
								<Input
									id="aw-topic"
									value={form.topic}
									onChange={(e) => setForm({ ...form, topic: e.target.value })}
								/>
							</div>
						</div>
						<div>
							<Label htmlFor="aw-def">{COPY.admin.field_definition}</Label>
							<Textarea
								id="aw-def"
								value={form.definition}
								onChange={(e) =>
									setForm({ ...form, definition: e.target.value })
								}
								rows={2}
								aria-invalid={Boolean(fieldErrors.definition)}
							/>
							{fieldErrors.definition ? (
								<p className="mt-1 text-sm text-destructive">
									{fieldErrors.definition}
								</p>
							) : null}
						</div>
						<div>
							<Label htmlFor="aw-ex">{COPY.admin.field_example}</Label>
							<Textarea
								id="aw-ex"
								value={form.example}
								onChange={(e) => setForm({ ...form, example: e.target.value })}
								rows={2}
								aria-invalid={Boolean(fieldErrors.example)}
							/>
							{fieldErrors.example ? (
								<p className="mt-1 text-sm text-destructive">
									{fieldErrors.example}
								</p>
							) : null}
						</div>
						<label className="flex min-h-11 items-center gap-2.5 text-sm">
							<input
								type="checkbox"
								checked={form.published}
								onChange={(e) =>
									setForm({ ...form, published: e.target.checked })
								}
								className="size-4 accent-[var(--primary)]"
							/>{" "}
							{COPY.admin.published_label}
						</label>
						<div className="flex gap-2">
							<Button type="submit">
								<Plus aria-hidden />
								{editingId ? COPY.admin.save_changes : COPY.admin.create_word}
							</Button>
							{editingId ? (
								<Button
									type="button"
									variant="outline"
									onClick={() => {
										setEditingId(null);
										setForm({ ...emptyForm });
									}}
								>
									{COPY.admin.cancel_edit}
								</Button>
							) : null}
						</div>
					</form>
				</section>

				<section
					aria-labelledby="csv-heading"
					className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<h2
						id="csv-heading"
						className="flex items-center gap-2 font-display text-xl font-semibold"
					>
						<Upload className="size-5 text-primary" aria-hidden />
						{COPY.admin.csv_heading}
					</h2>
					<p className="mt-2 text-sm text-muted-foreground">
						Columns: <code>{COPY.admin.csv_hint}</code> (only headword and
						definition are required). You will preview and validate before
						anything is committed.
					</p>
					<div className="mt-3 space-y-2">
						<div>
							<Label htmlFor="csv-file">{COPY.admin.upload_csv}</Label>
							<Input
								id="csv-file"
								type="file"
								accept=".csv,text/csv"
								onChange={async (e) => {
									const f = e.target.files?.[0];
									if (f) previewCsv(await f.text());
								}}
							/>
						</div>
						<div>
							<Label htmlFor="csv-text">{COPY.admin.paste_csv}</Label>
							<Textarea
								id="csv-text"
								value={csvText}
								onChange={(e) => setCsvText(e.target.value)}
								rows={4}
								placeholder={COPY.admin.csv_placeholder}
							/>
						</div>
						<Button variant="secondary" onClick={() => previewCsv(csvText)}>
							{COPY.admin.preview_validate}
						</Button>
					</div>
					{csvRows.length ? (
						<div className="mt-4">
							<p className="text-sm" aria-live="polite">
								<strong>
									{csvRows.filter((r) => !r.errors.length).length}
								</strong>{" "}
								valid ·{" "}
								<strong>{csvRows.filter((r) => r.errors.length).length}</strong>{" "}
								with errors
							</p>
							<div className="mt-2 max-h-52 overflow-auto rounded-xl border border-border">
								<table className="w-full text-left text-xs">
									<thead className="bg-muted">
										<tr>
											<th className="px-2 py-1.5">{COPY.admin.col_line}</th>
											<th className="px-2 py-1.5">{COPY.admin.col_headword}</th>
											<th className="px-2 py-1.5">{COPY.admin.col_status}</th>
										</tr>
									</thead>
									<tbody>
										{csvRows.map((r) => (
											<tr key={r.line} className="border-t border-border">
												<td className="px-2 py-1.5">{r.line}</td>
												<td className="px-2 py-1.5">
													{r.fields.headword || "(empty)"}
												</td>
												<td
													className={cn(
														"px-2 py-1.5",
														r.errors.length
															? "text-destructive"
															: "text-success",
													)}
												>
													{r.errors.length ? r.errors.join("; ") : "✓ Ready"}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
							<Button className="mt-3" onClick={commitCsv}>
								{COPY.admin.commit_rows}
							</Button>
						</div>
					) : null}
				</section>
			</div>

			<section
				aria-labelledby="collection-heading"
				className="mt-4 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
			>
				<h2
					id="collection-heading"
					className="font-display text-xl font-semibold"
				>
					{COPY.admin.create_collection_heading}
				</h2>
				<form
					onSubmit={saveCollection}
					className="mt-4 grid gap-4 lg:grid-cols-2"
				>
					<div className="space-y-3">
						<div>
							<Label htmlFor="collection-name">
								{COPY.admin.collection_name_label}
							</Label>
							<Input
								id="collection-name"
								value={collectionName}
								onChange={(e) => setCollectionName(e.target.value)}
								placeholder={COPY.admin.collection_name_placeholder}
							/>
						</div>
						<div>
							<Label htmlFor="collection-desc">
								{COPY.admin.description_label}
							</Label>
							<Input
								id="collection-desc"
								value={collectionDesc}
								onChange={(e) => setCollectionDesc(e.target.value)}
								placeholder={COPY.admin.description_placeholder}
							/>
						</div>
						<div>
							<Label htmlFor="collection-cat">
								{COPY.admin.category_label}
							</Label>
							<Select
								id="collection-cat"
								value={collectionCategory}
								onChange={(e) => setCollectionCategory(e.target.value)}
							>
								{[
									COPY.admin.cat_phrasal,
									COPY.admin.cat_business,
									COPY.admin.cat_travel,
									COPY.admin.cat_academic,
									COPY.admin.cat_idioms,
									COPY.admin.cat_collocations,
								].map((c) => (
									<option key={c}>{c}</option>
								))}
							</Select>
						</div>
					</div>
					<div>
						<Label htmlFor="collection-search">
							{fill(COPY.admin.add_words_label_template, {
								count: collectionWordIds.length,
							})}
						</Label>
						<Input
							id="collection-search"
							value={collectionSearch}
							onChange={(e) => setCollectionSearch(e.target.value)}
							placeholder={COPY.admin.search_add_placeholder}
						/>
						{collectionHits.length ? (
							<ul className="mt-2 space-y-1.5">
								{collectionHits.map((w) => (
									<li
										key={w.id}
										className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm"
									>
										<span>
											<strong>{w.headword}</strong>{" "}
											<span className="text-muted-foreground">
												{w.definition}
											</span>
										</span>
										{collectionWordIds.includes(w.id) ? (
											<Badge>{COPY.admin.added_badge}</Badge>
										) : (
											<Button
												size="sm"
												variant="secondary"
												type="button"
												onClick={() =>
													setCollectionWordIds((prev) => [...prev, w.id])
												}
											>
												{COPY.admin.add_button}
											</Button>
										)}
									</li>
								))}
							</ul>
						) : null}
						{collectionWordIds.length ? (
							<div className="mt-2 flex flex-wrap gap-1.5">
								{collectionWordIds.map((id) => {
									const w = adminWords.find((x) => x.id === id);
									return w ? (
										<button
											key={id}
											type="button"
											onClick={() =>
												setCollectionWordIds((prev) =>
													prev.filter((x) => x !== id),
												)
											}
											className="rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
											aria-label={fill(COPY.admin.remove_aria_template, {
												headword: w.headword,
											})}
										>
											{w.headword} ×
										</button>
									) : null;
								})}
							</div>
						) : null}
						<Button className="mt-4" type="submit">
							<Plus aria-hidden />
							{COPY.admin.create_collection_button}
						</Button>
						<p className="mt-2 text-xs text-muted-foreground">
							{COPY.admin.create_collection_note}
						</p>
					</div>
				</form>
			</section>

			<section
				aria-labelledby="words-heading"
				className="mt-4 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
			>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h2 id="words-heading" className="font-display text-xl font-semibold">
						Words ({adminWords.length})
					</h2>
					<div className="w-full max-w-xs">
						<Label htmlFor="admin-search" className="sr-only">
							{COPY.admin.search_words_heading}
						</Label>
						<Input
							id="admin-search"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder={COPY.admin.search_words_placeholder}
						/>
					</div>
				</div>
				<div className="mt-3 overflow-x-auto rounded-xl border border-border">
					<table className="w-full min-w-[640px] text-left text-sm">
						<caption className="sr-only">{COPY.admin.manage_words_sub}</caption>
						<thead className="bg-muted/70">
							<tr>
								<th className="px-3 py-2">{COPY.admin.col_word}</th>
								<th className="px-3 py-2">{COPY.admin.field_type}</th>
								<th className="px-3 py-2">{COPY.admin.col_level}</th>
								<th className="px-3 py-2">{COPY.admin.col_published}</th>
								<th className="px-3 py-2">{COPY.admin.col_actions}</th>
							</tr>
						</thead>
						<tbody>
							{filtered.map((w) => (
								<tr key={w.id} className="border-t border-border">
									<td className="px-3 py-2">
										<strong>{w.headword}</strong>
										<span className="block max-w-xs truncate text-xs text-muted-foreground">
											{w.definition}
										</span>
									</td>
									<td className="px-3 py-2">{w.type}</td>
									<td className="px-3 py-2">
										<CefrBadge level={w.cefr} />
									</td>
									<td className="px-3 py-2">
										{w.published ? (
											<Badge className="bg-success/15 text-success border-success/30">
												{COPY.admin.live}
											</Badge>
										) : (
											<Badge>{COPY.admin.draft}</Badge>
										)}
									</td>
									<td className="px-3 py-2">
										<div className="flex gap-1.5">
											<Button
												size="sm"
												variant="outline"
												onClick={() => editWord(w)}
											>
												<Pencil aria-hidden />
												{COPY.admin.edit}
											</Button>
											<Button
												size="sm"
												variant="ghost"
												onClick={() => setDeleteTarget(w)}
												aria-label={fill(COPY.admin.delete_aria_template, {
													headword: w.headword,
												})}
											>
												<Trash2 aria-hidden />
											</Button>
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<p className="mt-2 text-xs text-muted-foreground">
					Showing {filtered.length} of {adminWords.length} words. Editing a
					bundled word creates an admin override; deleting hides it for learners
					on this device (and marks it deleted in hosted mode).
				</p>
			</section>

			<Dialog
				open={Boolean(deleteTarget)}
				onOpenChange={(o) => {
					if (!o) setDeleteTarget(null);
				}}
			>
				<DialogContent>
					<DialogTitle className="font-display text-xl font-semibold">
						Delete “{deleteTarget?.headword}”?
					</DialogTitle>
					<DialogDescription className="mt-2 text-sm text-muted-foreground">
						{COPY.admin.delete_body}
					</DialogDescription>
					<div className="mt-5 flex justify-end gap-2">
						<DialogClose asChild>
							<Button variant="outline">{COPY.admin.cancel}</Button>
						</DialogClose>
						<Button
							variant="destructive"
							onClick={() => {
								if (deleteTarget) {
									deleteWord(deleteTarget.id);
									toast.success(
										fill(COPY.admin.deleted_template, {
											headword: deleteTarget.headword,
										}),
									);
								}
								setDeleteTarget(null);
							}}
						>
							{COPY.admin.delete_word_button}
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
