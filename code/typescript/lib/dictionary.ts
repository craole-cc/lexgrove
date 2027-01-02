import type { WordEntry } from "@/typescript/generated/content/types";
import { COPY, fill } from "@/typescript/lib/content/copy";

/** Entry shape returned by that_word's `/search/data` JSON, normalised. */
export interface LivePhonetic {
	text?: string;
	audio?: string;
	region?: string;
}

export interface LiveDefinition {
	text: string;
	examples: string[];
	synonyms: string[];
}

export interface LiveSense {
	partOfSpeech: string;
	synonyms: string[];
	antonyms: string[];
	definitions: LiveDefinition[];
}

export interface LiveEntry {
	headword: string;
	phonetics: LivePhonetic[];
	senses: LiveSense[];
	etymology: string[];
}

export interface LiveDictionaryResponse {
	query: string;
	entries: LiveEntry[];
	source: string;
}

export interface RelatedGroup {
	label: string;
	terms: string[];
}

/** Canonical that_word origin for outbound "full entry" links. */
export const TWORD_BASE_URL = "https://tword.craole.cc";

export function normalizeQuery(q: string): string {
	return q.toLowerCase().trim().replace(/\s+/g, " ");
}

/**
 * Find a Lexgrove entry for a free-text query: exact headword, then slug
 * form ("look after" -> "look-after"), then prefix, then substring.
 */
export function findLocalEntry(
	words: WordEntry[],
	q: string,
): WordEntry | undefined {
	const needle = normalizeQuery(q);
	if (!needle) return undefined;
	const exact = words.find((w) => normalizeQuery(w.headword) === needle);
	if (exact) return exact;
	const slug = words.find((w) => w.id === needle.replace(/ /g, "-"));
	if (slug) return slug;
	const prefix = words.find((w) =>
		normalizeQuery(w.headword).startsWith(needle),
	);
	if (prefix) return prefix;
	return words.find((w) => normalizeQuery(w.headword).includes(needle));
}

const PARTICLES = new Set([
	"after",
	"around",
	"away",
	"back",
	"down",
	"in",
	"into",
	"off",
	"on",
	"out",
	"over",
	"through",
	"up",
]);

/**
 * Thesaurus-style groups for the Related tab, built from Lexgrove's own
 * graph: curated synonyms (when present), the phrasal-verb family generated
 * in RELATED, other entries sharing the trailing particle, same-topic
 * neighbours, and a POS+level fallback so the tab is never empty.
 */
export function relatedGroups(
	word: WordEntry,
	words: WordEntry[],
	relatedIds: string[],
): RelatedGroup[] {
	const groups: RelatedGroup[] = [];
	const seen = new Set<string>([word.headword.toLowerCase()]);
	const push = (label: string, terms: string[]) => {
		const fresh = terms.filter((t) => !seen.has(t.toLowerCase()));
		for (const t of fresh) seen.add(t.toLowerCase());
		if (fresh.length > 0) groups.push({ label, terms: fresh });
	};

	if (word.synonyms.length > 0) push("Synonyms", word.synonyms);

	const byId = new Map(words.map((w) => [w.id, w]));
	const family = relatedIds
		.map((id) => byId.get(id)?.headword)
		.filter((h): h is string => Boolean(h));
	const firstWord = word.headword.split(" ")[0];
	if (family.length > 0)
		push(
			fill(COPY.dictionary_lib.more_with_template, { word: firstWord }),
			family,
		);

	const parts = word.headword.split(" ");
	const particle = parts[parts.length - 1];
	if (parts.length > 1 && PARTICLES.has(particle)) {
		const sameParticle = words
			.filter(
				(w) =>
					w.id !== word.id &&
					w.type === word.type &&
					w.headword.split(" ").pop() === particle,
			)
			.slice(0, 8)
			.map((w) => w.headword);
		push(fill(COPY.dictionary_lib.with_template, { particle }), sameParticle);
	}

	const sameTopic = words
		.filter((w) => w.id !== word.id && w.topic === word.topic)
		.slice(0, 8)
		.map((w) => w.headword);
	if (sameTopic.length > 0)
		push(
			fill(COPY.dictionary_lib.same_topic_template, { topic: word.topic }),
			sameTopic,
		);

	const total = groups.reduce((n, g) => n + g.terms.length, 0);
	if (total < 4) {
		const more = words
			.filter(
				(w) => w.id !== word.id && w.pos === word.pos && w.cefr === word.cefr,
			)
			.slice(0, 8)
			.map((w) => w.headword);
		push(`More ${word.pos} · ${word.cefr}`, more);
	}
	return groups;
}

function dedupePreservingOrder(terms: string[]): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const t of terms) {
		const key = t.toLowerCase();
		if (!seen.has(key)) {
			seen.add(key);
			out.push(t);
		}
	}
	return out;
}

/** All synonyms for a live that_word entry, merged across senses. */
export function liveSynonyms(entry: LiveEntry): string[] {
	return dedupePreservingOrder([
		...entry.senses.flatMap((s) => s.synonyms),
		...entry.senses.flatMap((s) => s.definitions.flatMap((d) => d.synonyms)),
	]);
}

/** All antonyms for a live that_word entry, merged across senses. */
export function liveAntonyms(entry: LiveEntry): string[] {
	return dedupePreservingOrder(entry.senses.flatMap((s) => s.antonyms));
}

/** All example sentences for a live that_word entry, in entry order. */
export function liveExamples(entry: LiveEntry): string[] {
	return entry.senses.flatMap((s) => s.definitions.flatMap((d) => d.examples));
}

function escapeRegExp(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Split `text` into hit/non-hit segments for the headword, including common
 * inflected forms of the first word ("look after" hits "looks after",
 * "looked after", "looking after"). Mirrors utils.highlight's segment shape.
 */
export interface HighlightSegment {
	text: string;
	hit: boolean;
	/** Offset of this segment within the source text. */
	start: number;
}

export function highlightHeadword(
	text: string,
	headword: string,
): HighlightSegment[] {
	const hw = headword.trim().toLowerCase();
	if (!hw) return [{ text, hit: false, start: 0 }];
	const parts = hw.split(" ");
	const first = parts[0];
	const rest = parts.slice(1).join(" ");
	const stem = first.endsWith("e") ? first.slice(0, -1) : first;
	const firstForms = [
		first,
		`${first}s`,
		`${first}es`,
		`${first}d`,
		`${first}ed`,
		`${first}ing`,
		`${stem}ing`,
	];
	const forms = new Set<string>([hw]);
	for (const f of firstForms) forms.add(rest ? `${f} ${rest}` : f);
	const pattern = [...forms]
		.sort((a, b) => b.length - a.length)
		.map(escapeRegExp)
		.join("|");
	const re = new RegExp(`\\b(?:${pattern})\\b`, "gi");
	const out: HighlightSegment[] = [];
	let lastIndex = 0;
	let m: RegExpExecArray | null = re.exec(text);
	while (m !== null) {
		if (m.index > lastIndex)
			out.push({
				text: text.slice(lastIndex, m.index),
				hit: false,
				start: lastIndex,
			});
		out.push({ text: m[0], hit: true, start: m.index });
		lastIndex = m.index + m[0].length;
		if (m[0].length === 0) re.lastIndex += 1;
		m = re.exec(text);
	}
	if (lastIndex < text.length)
		out.push({ text: text.slice(lastIndex), hit: false, start: lastIndex });
	return out.length > 0 ? out : [{ text, hit: false, start: 0 }];
}

export interface HeadwordBlank {
	before: string;
	answer: string;
	after: string;
}

/**
 * Split an example around the first highlighted headword form. Returns null
 * when the example does not contain the headword (or a common inflection),
 * so callers can fall back to showing the sentence intact.
 */
export function blankHeadwordExample(
	text: string,
	headword: string,
): HeadwordBlank | null {
	const segments = highlightHeadword(text, headword);
	const index = segments.findIndex((segment) => segment.hit);
	if (index < 0) return null;
	const hit = segments[index];
	if (!hit) return null;
	return {
		before: segments
			.slice(0, index)
			.map((segment) => segment.text)
			.join(""),
		answer: hit.text,
		after: segments
			.slice(index + 1)
			.map((segment) => segment.text)
			.join(""),
	};
}

export type BranchKind = "near" | "contrast" | "travels" | "family";

export interface BranchNode {
	term: string;
	kind: BranchKind;
	note?: string;
	example?: string;
}

export interface RootNode {
	term: string;
	note: string;
	example?: string;
}

/** YouGlish real-speaker video page for a word/phrase. */
export function youglishUrl(word: string): string {
	return `https://youglish.com/pronounce/${encodeURIComponent(word.trim())}/english`;
}

/** Full entry page for a word on that_word. */
export function twordEntryUrl(word: string): string {
	return `${TWORD_BASE_URL}/search?query=${encodeURIComponent(word.trim())}`;
}

function strArray(v: unknown): string[] {
	return Array.isArray(v)
		? v.filter((x): x is string => typeof x === "string")
		: [];
}

function exampleText(v: unknown): string {
	if (typeof v === "string") return v;
	if (v && typeof v === "object") {
		const o = v as Record<string, unknown>;
		for (const k of ["text", "example", "sentence"]) {
			if (typeof o[k] === "string") return o[k] as string;
		}
	}
	return "";
}

/**
 * Defensively normalise one raw that_word `/search/data` entry into the
 * shared LiveEntry shape. Unknown/mistyped fields degrade to empty lists.
 */
export function normalizeLiveEntry(raw: unknown): LiveEntry | null {
	if (!raw || typeof raw !== "object") return null;
	const e = raw as Record<string, unknown>;
	const headword = typeof e.headword === "string" ? e.headword : "";
	if (!headword) return null;

	const phoneticsRaw = Array.isArray(e.phonetics) ? e.phonetics : [];
	const phonetics: LivePhonetic[] = phoneticsRaw
		.map((p) => {
			const o = (p ?? {}) as Record<string, unknown>;
			return {
				text: typeof o.text === "string" ? o.text : undefined,
				audio: typeof o.audio === "string" ? o.audio : undefined,
				region: typeof o.region === "string" ? o.region : undefined,
			};
		})
		.filter((p) => p.text || p.audio);

	const sensesRaw = Array.isArray(e.senses) ? e.senses : [];
	const senses: LiveSense[] = sensesRaw
		.map((s) => {
			const o = (s ?? {}) as Record<string, unknown>;
			const defsRaw = Array.isArray(o.definitions) ? o.definitions : [];
			const definitions: LiveDefinition[] = defsRaw
				.map((d) => {
					const dd = (d ?? {}) as Record<string, unknown>;
					return {
						text: typeof dd.text === "string" ? dd.text : "",
						examples: [
							...strArray(dd.examples),
							...(Array.isArray(dd.attributedExamples)
								? dd.attributedExamples.map(exampleText)
								: []),
						].filter(Boolean),
						synonyms: strArray(dd.synonyms),
					};
				})
				.filter((d) => d.text.length > 0);
			return {
				partOfSpeech:
					typeof o.part_of_speech === "string" ? o.part_of_speech : "",
				synonyms: strArray(o.synonyms),
				antonyms: strArray(o.antonyms),
				definitions,
			};
		})
		.filter((s) => s.definitions.length > 0);

	return { headword, phonetics, senses, etymology: strArray(e.etymology) };
}
