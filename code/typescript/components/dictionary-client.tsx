"use client";
import {
	Clapperboard,
	ExternalLink,
	RefreshCw,
	Search,
	Sprout,
	Turtle,
	Volume2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { LANGUAGES, RELATED } from "@/typescript/generated/content";
import type {
	LanguageCode,
	WordEntry,
} from "@/typescript/generated/content/types";
import { CefrBadge } from "@/typescript/components/shared";
import { Button } from "@/typescript/components/ui/button";
import {
	Input,
	Label,
	Select,
	Textarea,
} from "@/typescript/components/ui/controls";
import {
	type BranchKind,
	type BranchNode,
	blankHeadwordExample,
	findLocalEntry,
	type HeadwordBlank,
	highlightHeadword,
	type LiveDictionaryResponse,
	type LiveEntry,
	liveAntonyms,
	liveExamples,
	liveSynonyms,
	normalizeQuery,
	type RootNode,
	relatedGroups,
	twordEntryUrl,
	youglishUrl,
} from "@/typescript/lib/dictionary";
import { useAllWords, useStore } from "@/typescript/lib/store";
import { cn } from "@/typescript/lib/utils";

type JourneyTab = "plant" | "grow" | "reap";
type MissionStep = "guess" | "listen" | "branches" | "sentence" | "plant";
type SceneType = "care" | "sapling" | "door" | "sprout";

const JOURNEY_TABS: { id: JourneyTab; label: string; hint: string }[] = [
	{
		id: "plant",
		label: "Plant it",
		hint: "picture it, then peek at the meaning",
	},
	{ id: "grow", label: "Grow it", hint: "branches above, roots below" },
	{ id: "reap", label: "Reap it", hint: "hear it, watch it, say your own" },
];

const MISSION_STEPS: { id: MissionStep; label: string }[] = [
	{ id: "guess", label: "Guess from the scene" },
	{ id: "listen", label: "Listen & repeat the sound" },
	{ id: "branches", label: "Explore its branches" },
	{ id: "sentence", label: "Say a sentence of your own" },
	{ id: "plant", label: "Plant it in your garden" },
];

const BRANCH_LABELS: Record<BranchKind, string> = {
	near: "near in meaning",
	contrast: "opposite / contrast",
	travels: "travels with it",
	family: "same family",
};

const BRANCH_POSITIONS = [
	{ x: 19, y: 20 },
	{ x: 50, y: 12 },
	{ x: 81, y: 20 },
	{ x: 13, y: 52 },
	{ x: 87, y: 52 },
	{ x: 22, y: 82 },
	{ x: 50, y: 88 },
	{ x: 78, y: 82 },
];

const FALLBACK_PARTICLES = [
	"for",
	"at",
	"up",
	"out",
	"into",
	"after",
	"back",
	"down",
	"off",
	"on",
	"over",
	"around",
	"away",
	"through",
];

const PARTICLE_WORDS = new Set(FALLBACK_PARTICLES);
const LIVE_GARDEN_KEY = "lexgrove-dictionary-garden";
const GARDEN_DOTS = Array.from({ length: 12 }, (_, i) => ({
	id: `garden-dot-${i}`,
	background:
		["var(--primary)", "#b2793f", "var(--accent)"][i % 3] ?? "var(--primary)",
}));

interface TitlePart {
	id: string;
	text: string;
	accent?: boolean;
	stress?: boolean;
}

interface Choice {
	text: string;
	correct: boolean;
	say?: string;
}

interface ParticleOption {
	phrase: string;
	meaning: string;
	example: string;
}

interface CuratedEncounter {
	titleParts: TitlePart[];
	syllables?: { form: string; ipa?: string }[];
	sceneBefore?: string;
	sceneAfter?: string;
	sceneAnswer?: string;
	choices?: Choice[];
	hint?: string;
	plainDef?: string;
	otherWords?: string[];
	markedExample?: string;
	noticeTitle?: string;
	noticeText?: string;
	story?: string;
	collocations?: string[];
	roots?: RootNode[];
	branches: BranchNode[];
	particles?: ParticleOption[];
	examples?: string[];
	richerExamples?: string[];
	sceneType?: SceneType;
	sceneCaption?: string;
	builderSlots?: string[][];
	translations?: Partial<Record<LanguageCode, string>>;
	levelLabel?: string;
}

interface EncounterModel {
	key: string;
	headword: string;
	eyebrow: string;
	titleParts: TitlePart[];
	syllables: { form: string; ipa?: string }[];
	phonetic?: string;
	gloss: string;
	levelLabel: string;
	definition: string;
	definitions: { label?: string; text: string }[];
	otherWords: string[];
	sceneBlank?: HeadwordBlank;
	choices: Choice[];
	hint?: string;
	markedExample?: string;
	noticeTitle?: string;
	noticeText?: string;
	story?: string;
	collocations: string[];
	roots: RootNode[];
	branches: BranchNode[];
	particles: ParticleOption[];
	examples: string[];
	richerExamples: string[];
	sceneType: SceneType;
	sceneCaption?: string;
	builderSlots?: string[][];
	sourceNote?: string;
	local?: WordEntry;
	live?: LiveEntry;
}

type LiveState =
	| { status: "idle" }
	| { status: "loading"; query: string }
	| { status: "ready"; query: string; data: LiveDictionaryResponse }
	| { status: "error"; query: string; message: string };

const CURATED: Record<string, CuratedEncounter> = {
	"look after": {
		titleParts: [
			{ id: "look-after-look", text: "look" },
			{ id: "look-after-after", text: "after", accent: true },
		],
		syllables: [
			{ form: "look", ipa: "lʊk" },
			{ form: "after", ipa: "ˈɑːftər" },
		],
		sceneBefore: "Grandma ",
		sceneAfter: " the children while their parents are at work.",
		sceneAnswer: "looks after",
		choices: [
			{
				text: "looks after",
				correct: true,
				say: "Yes — she’s taking care of them.",
			},
			{
				text: "looks for",
				correct: false,
				say: "“Looks for” means she is searching for them. Who is caring for them, then?",
			},
			{
				text: "looks at",
				correct: false,
				say: "“Looks at” is just watching. Here, Grandma is responsible for them.",
			},
		],
		hint: "Hint: the children are safe, fed and cared for.",
		plainDef: "take care of someone or something",
		otherWords: ["care for", "watch over", "mind"],
		markedExample: "Can you look after my dog this weekend?",
		noticeTitle: "Keep the chunk together",
		noticeText:
			"Say the whole phrase, then the person: look after it — never “look it after”. Think of after as staying close beside someone.",
		story:
			"Two small pieces, one big idea: look (watch) + after (follow behind, stay with) → stay near, and care.",
		collocations: [
			"look after children",
			"look after it",
			"look after the garden",
			"look after someone you love",
		],
		roots: [
			{
				term: "look — to watch, to seek",
				note: "From Old English lōcian, to look or watch. The seeking eye is still inside the phrase.",
				example: "Can you look after the children while I cook?",
			},
			{
				term: "after — behind, following",
				note: "From Old English æfter, behind or following. To look after someone is almost literally to keep your eye following them.",
				example: "She looked after her brother all summer.",
			},
		],
		branches: [
			{
				term: "take care of",
				kind: "near",
				note: "The all-round twin. Works for people, pets and plants, in almost any situation.",
				example: "She takes care of her father since his surgery.",
			},
			{
				term: "mind",
				kind: "near",
				note: "Very common in British English for looking after children or things — often for a short time.",
				example: "Could you mind the shop while I’m out?",
			},
			{
				term: "watch over",
				kind: "near",
				note: "Protecting from a slight distance. Lovely for parents, luck, or a sleeping town.",
				example: "The old lighthouse watches over the bay.",
			},
			{
				term: "neglect",
				kind: "contrast",
				note: "The opposite: failing to give the care that is needed.",
				example: "The garden was neglected while they travelled.",
			},
			{
				term: "ignore",
				kind: "contrast",
				note: "Choosing not to notice or act — care’s quiet opposite.",
				example: "He felt ignored all evening.",
			},
			{
				term: "children",
				kind: "travels",
				note: "The classic companion: the person most often looked after.",
				example: "She looks after children at the nursery.",
			},
			{
				term: "the garden",
				kind: "travels",
				note: "Plants get looked after too — watered, weeded, tended.",
				example: "He looks after the garden every morning.",
			},
			{
				term: "lookout",
				kind: "family",
				note: "Same family: a person watching carefully (on the lookout = watching for something).",
				example: "Keep a lookout for the postman.",
			},
		],
		particles: [
			{
				phrase: "look after",
				meaning: "take care of someone or something",
				example: "Can you look after my dog this weekend?",
			},
			{
				phrase: "look up",
				meaning: "search for information · admire someone",
				example: "I looked up the word in my dictionary.",
			},
			{
				phrase: "look for",
				meaning: "try to find something",
				example: "She’s looking for her keys again.",
			},
			{
				phrase: "look out",
				meaning: "be careful — danger nearby",
				example: "Look out! A cyclist is coming.",
			},
			{
				phrase: "look into",
				meaning: "investigate; find out more about",
				example: "The council will look into the problem.",
			},
		],
		examples: [
			"Can you look after my dog this weekend?",
			"My grandmother looks after the children.",
		],
		richerExamples: [
			"After her surgery, Mara looked after her father until he could manage alone.",
			"Volunteers look after the community garden behind the library.",
		],
		sceneType: "care",
		sceneCaption:
			"Care is not just looking. It is staying nearby — kettle on, door open, someone you trust in charge.",
		builderSlots: [
			["I", "We", "Grandma"],
			["look after", "looks after"],
			["my little brother", "the neighbour’s cat", "our classroom plants"],
			["every Saturday morning.", "when it rains.", "after school."],
		],
	},
	resilient: {
		titleParts: [
			{ id: "resilient-re", text: "re" },
			{ id: "resilient-sil", text: "sil", stress: true },
			{ id: "resilient-ient", text: "ient" },
		],
		syllables: [
			{ form: "re", ipa: "rɪ" },
			{ form: "sil", ipa: "ˈzɪl" },
			{ form: "ient", ipa: "iənt" },
		],
		sceneBefore:
			"After the storm, the young tree bent… then stood tall again. It was ",
		sceneAfter: ".",
		sceneAnswer: "resilient",
		choices: [
			{
				text: "resilient",
				correct: true,
				say: "Yes — it bent, but it came back strong.",
			},
			{
				text: "fragile",
				correct: false,
				say: "“Fragile” means it breaks easily. This tree didn’t break.",
			},
			{
				text: "invisible",
				correct: false,
				say: "We can see the tree fine. Think about what it did after the storm.",
			},
		],
		hint: "Hint: it bent, but it did not break — it recovered.",
		plainDef:
			"able to become strong, healthy or happy again quickly after trouble",
		otherWords: ["flexible", "strong", "able to bounce back"],
		markedExample: "Children are often resilient in difficult times.",
		noticeTitle: "Bending is allowed",
		noticeText:
			"Resilient doesn’t mean “never falls”. It means falls — and recovers. Trees, towns, minds and economies can all be resilient.",
		story:
			"From Latin resilire — to leap back. Two thousand years later, the leap is still in the word.",
		collocations: [
			"a resilient mind",
			"a resilient community",
			"a resilient economy",
			"resilient children",
		],
		roots: [
			{
				term: "re- — back, again",
				note: "The Latin prefix re- means back or again. The bounce inside resilient is a returning.",
				example: "Resilient trees spring back after storms.",
			},
			{
				term: "silire — to leap",
				note: "Latin resilire (re- + salire, to leap): to leap back. The word began its life as a jump.",
				example: "Resilience is a leap back, practised daily.",
			},
		],
		branches: [
			{
				term: "flexible",
				kind: "near",
				note: "Bends without breaking — close cousin, more about shape than recovery.",
				example: "Flexible plans survive busy weeks.",
			},
			{
				term: "adaptable",
				kind: "near",
				note: "Changes to fit new conditions — resilient in a moving world.",
				example: "Adaptable learners try new strategies.",
			},
			{
				term: "strong",
				kind: "near",
				note: "The everyday neighbour: power that lasts. Resilient adds the comeback.",
				example: "She stayed strong through a hard year.",
			},
			{
				term: "brittle",
				kind: "contrast",
				note: "Hard but snaps. The exact opposite strategy.",
				example: "Old plastic becomes brittle in the sun.",
			},
			{
				term: "fragile",
				kind: "contrast",
				note: "Easily broken or harmed — handle with care.",
				example: "The situation remains fragile.",
			},
			{
				term: "a resilient mind",
				kind: "travels",
				note: "For people: calm that recovers its balance.",
				example: "A resilient mind treats setbacks as weather.",
			},
			{
				term: "a resilient economy",
				kind: "travels",
				note: "For systems: shocks happen, recovery follows.",
				example: "Ports helped the economy stay resilient.",
			},
			{
				term: "resilience",
				kind: "family",
				note: "The noun form — the quality itself.",
				example: "Resilience grows with practice, like a muscle.",
			},
		],
		examples: [
			"Children can be very resilient.",
			"The town is resilient after the flood.",
		],
		richerExamples: [
			"A resilient economy doesn’t avoid shocks — it recovers from them.",
			"She stayed resilient through months of treatment, one small day at a time.",
		],
		sceneType: "sapling",
		sceneCaption:
			"A sapling’s superpower is not stiff strength. It is the spring back.",
		translations: { es: "resiliente" },
		levelLabel: "B2 — a word for stories and news",
		builderSlots: [
			["After a hard week,", "This year,", "After the storm,"],
			["I was resilient", "our town was resilient", "she stayed resilient"],
			[
				"because I rested,",
				"because neighbours helped,",
				"because she kept going,",
			],
			["and asked for help.", "one day at a time.", "step by step."],
		],
	},
	serendipity: {
		titleParts: [
			{ id: "serendipity-seren", text: "seren" },
			{ id: "serendipity-dip", text: "dip", stress: true },
			{ id: "serendipity-ity", text: "ity" },
		],
		syllables: [
			{ form: "ser", ipa: "ˈser" },
			{ form: "en", ipa: "ən" },
			{ form: "dip", ipa: "ˈdɪp" },
			{ form: "ity", ipa: "ɪti" },
		],
		sceneBefore:
			"We turned down the wrong street, found a tiny bookshop, and met old friends inside. Pure ",
		sceneAfter: "!",
		sceneAnswer: "serendipity",
		choices: [
			{
				text: "serendipity",
				correct: true,
				say: "Exactly — a happy discovery you weren’t even looking for.",
			},
			{
				text: "coincidence",
				correct: false,
				say: "Close! A coincidence is just two events together. This one was also lucky and delightful.",
			},
			{
				text: "destiny",
				correct: false,
				say: "“Destiny” feels planned. This was the opposite — a lovely accident.",
			},
		],
		hint: "Hint: happy + by accident + you found something wonderful.",
		plainDef:
			"the luck of finding something delightful when you were not looking for it",
		otherWords: ["a happy accident", "luck", "a lucky find"],
		markedExample: "Finding that café was pure serendipity.",
		noticeTitle: "Not just luck",
		noticeText:
			"Serendipity needs two ingredients: surprise and delight. A lost umbrella is luck; a lost umbrella that leads you to a street market is serendipity.",
		story:
			"Coined from a Persian fairy tale about the Three Princes of Serendip, famous for fortunate discoveries they never sought.",
		collocations: [
			"pure serendipity",
			"by serendipity",
			"a moment of serendipity",
		],
		roots: [
			{
				term: "Serendip — an old name for Sri Lanka",
				note: "Borrowed from the tale of the Three Princes of Serendip, lucky travellers famed for discovering what they never sought.",
				example: "By serendipity, they found the little bookshop.",
			},
			{
				term: "-ity — the state of being…",
				note: "The ending -ity turns a quality into a noun: the state of being serendipitous.",
				example: "Pure serendipity brought them together.",
			},
		],
		branches: [
			{
				term: "happy accident",
				kind: "near",
				note: "The everyday twin — same meaning, plainer clothes.",
				example: "Meeting you was a happy accident.",
			},
			{
				term: "chance meeting",
				kind: "near",
				note: "When the delight is meeting a person by luck.",
				example: "A chance meeting changed her career.",
			},
			{
				term: "fluke",
				kind: "near",
				note: "Pure luck, often sporting — less about discovery, more about surprise.",
				example: "His winning goal was a complete fluke.",
			},
			{
				term: "providence",
				kind: "near",
				note: "Formal and old-fashioned: luck that arrives exactly when needed.",
				example: "By providence, help arrived at dawn.",
			},
			{
				term: "a plan",
				kind: "contrast",
				note: "Intended on purpose — serendipity’s opposite.",
				example: "Nothing about the trip was a plan.",
			},
			{
				term: "pure serendipity",
				kind: "travels",
				note: "The classic pairing: pure + serendipity for maximum delight.",
				example: "Sitting next to him was pure serendipity.",
			},
			{
				term: "by serendipity",
				kind: "travels",
				note: "How it loves to travel in sentences: by serendipity, we found…",
				example: "By serendipity, they shared a taxi.",
			},
			{
				term: "serendipitous",
				kind: "family",
				note: "The adjective: describe the moment, meeting or discovery itself.",
				example: "A serendipitous encounter at the airport.",
			},
		],
		examples: [
			"Finding that little café was pure serendipity.",
			"By serendipity, we met our old teacher on the train.",
		],
		richerExamples: [
			"Science sometimes advances by serendipity — noticing what you were not looking for.",
			"Her career began by serendipity: a wrong address, a kind stranger, an open door.",
		],
		sceneType: "door",
		sceneCaption:
			"The wrong street, the right door. Some words are souvenirs of such moments.",
		translations: { es: "casualidad afortunada" },
		levelLabel: "B2–C1 — a word for storytellers",
		builderSlots: [
			["Finding that café was", "Meeting you was", "Losing my umbrella led to"],
			["pure serendipity", "sheer serendipity"],
			[
				"because we were lost",
				"because our train was late",
				"because we took the wrong street",
			],
			["and very hungry.", "in the best way.", "and it made my day."],
		],
	},
};

function uniqueStrings(values: string[]): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const value of values) {
		const term = value.trim();
		const key = term.toLowerCase();
		if (term && !seen.has(key)) {
			seen.add(key);
			out.push(term);
		}
	}
	return out;
}

function firstClause(text: string): string {
	return text.split(";")[0]?.trim() ?? text;
}

function levelPhrase(cefr: string): string {
	switch (cefr) {
		case "A1":
		case "A2":
			return "a word you can use today";
		case "B1":
			return "a word for everyday stories";
		case "B2":
			return "a word for stories and news";
		case "C1":
			return "a word for richer expression";
		default:
			return "a word to grow with";
	}
}

function genericTitleParts(
	headword: string,
	local: WordEntry | undefined,
): TitlePart[] {
	const parts = headword.split(" ");
	const last = parts[parts.length - 1] ?? headword;
	if (
		parts.length > 1 &&
		(local?.isPhrasal || PARTICLE_WORDS.has(last.toLowerCase()))
	) {
		return parts.map((text, i) => ({
			id: `${headword}-${i}`,
			text,
			accent: i === parts.length - 1,
		}));
	}
	return [{ id: headword, text: headword }];
}

function localWordForTerm(
	words: WordEntry[],
	term: string,
): WordEntry | undefined {
	const needle = normalizeQuery(term);
	return words.find((w) => normalizeQuery(w.headword) === needle);
}

function buildLocalBranches(
	local: WordEntry,
	words: WordEntry[],
	groups: { label: string; terms: string[] }[],
): BranchNode[] {
	const nodes: BranchNode[] = [];
	const push = (term: string, kind: BranchKind) => {
		const clean = term.trim();
		if (!clean) return;
		if (normalizeQuery(clean) === normalizeQuery(local.headword)) return;
		if (nodes.some((n) => normalizeQuery(n.term) === normalizeQuery(clean))) {
			return;
		}
		const found = localWordForTerm(words, clean);
		nodes.push({
			term: clean,
			kind,
			note: found ? firstClause(found.definition) : undefined,
			example: found?.examples[0],
		});
	};

	for (const group of groups) {
		const kind: BranchKind = group.label.startsWith("Synonyms")
			? "near"
			: group.label.startsWith("Same topic")
				? "travels"
				: "family";
		for (const term of group.terms) push(term, kind);
	}
	for (const term of local.collocations) push(term, "travels");
	return nodes;
}

function buildLiveBranches(entry: LiveEntry): BranchNode[] {
	const nodes: BranchNode[] = [];
	for (const term of liveSynonyms(entry)) nodes.push({ term, kind: "near" });
	for (const term of liveAntonyms(entry)) {
		nodes.push({ term, kind: "contrast" });
	}
	return nodes.filter(
		(node, index, all) =>
			all.findIndex(
				(n) => normalizeQuery(n.term) === normalizeQuery(node.term),
			) === index,
	);
}

function buildParticles(
	local: WordEntry | undefined,
	words: WordEntry[],
): ParticleOption[] {
	if (!local) return [];
	const first = normalizeQuery(local.headword).split(" ")[0] ?? "";
	const sameFirst = words.filter((w) =>
		normalizeQuery(w.headword).startsWith(`${first} `),
	);
	const ordered = [local, ...sameFirst.filter((w) => w.id !== local.id)];
	return ordered.slice(0, 5).map((w) => ({
		phrase: w.headword,
		meaning: firstClause(w.definition),
		example: w.examples[0] ?? "",
	}));
}

function rotateChoices(choices: Choice[], seedText: string): Choice[] {
	if (choices.length < 2) return choices;
	const hash = [...seedText].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
	const offset = hash % choices.length;
	return [...choices.slice(offset), ...choices.slice(0, offset)];
}

function buildGenericChoices(args: {
	headword: string;
	local?: WordEntry;
	live?: LiveEntry;
	blank: HeadwordBlank;
	words: WordEntry[];
	branches: BranchNode[];
}): Choice[] {
	const { headword, local, live, blank, words, branches } = args;
	const answer = blank.answer.trim();
	const blankParts = answer.split(/\s+/).filter(Boolean);
	const headParts = headword.trim().split(/\s+/).filter(Boolean);
	let distractors: string[] = [];

	if (blankParts.length > 1) {
		const firstForm = blankParts[0] ?? "";
		const firstHead = (headParts[0] ?? "").toLowerCase();
		const sameFirst = words
			.filter(
				(w) =>
					normalizeQuery(w.headword) !== normalizeQuery(headword) &&
					normalizeQuery(w.headword).startsWith(`${firstHead} `),
			)
			.slice(0, 4);
		distractors = sameFirst.map((w) => {
			const parts = w.headword.split(" ");
			return [firstForm, ...parts.slice(1)].join(" ");
		});
		if (distractors.length < 2) {
			const last = (blankParts[blankParts.length - 1] ?? "").toLowerCase();
			for (const particle of FALLBACK_PARTICLES) {
				if (particle !== last) distractors.push(`${firstForm} ${particle}`);
				if (distractors.length >= 2) break;
			}
		}
	} else {
		const terms = [
			...(local?.synonyms ?? []),
			...(live ? liveSynonyms(live) : []),
			...branches.filter((b) => b.kind === "near").map((b) => b.term),
		];
		distractors = terms.filter(
			(term) => term.trim().split(/\s+/).filter(Boolean).length === 1,
		);
	}

	distractors = uniqueStrings(distractors)
		.filter((term) => normalizeQuery(term) !== normalizeQuery(answer))
		.slice(0, 2);
	if (distractors.length < 2) return [];
	return rotateChoices(
		[
			{ text: answer, correct: true },
			...distractors.map((text) => ({ text, correct: false })),
		],
		headword,
	);
}

function buildEncounter(args: {
	local?: WordEntry;
	live?: LiveEntry;
	words: WordEntry[];
	groups: { label: string; terms: string[] }[];
}): EncounterModel | undefined {
	const { local, live, words, groups } = args;
	const headword = local?.headword ?? live?.headword;
	if (!headword) return undefined;

	const curated = CURATED[normalizeQuery(headword)];
	const baseExamples = local ? local.examples : live ? liveExamples(live) : [];
	const examples = curated?.examples ?? baseExamples;
	const richerExamples = curated?.richerExamples ?? examples.slice(2);
	const sceneCandidates = uniqueStrings([...examples, ...richerExamples]);

	let sceneBlank: HeadwordBlank | undefined;
	if (curated?.sceneBefore !== undefined && curated?.sceneAfter !== undefined) {
		sceneBlank = {
			before: curated.sceneBefore,
			answer: curated.sceneAnswer ?? headword,
			after: curated.sceneAfter,
		};
	} else {
		for (const example of sceneCandidates) {
			const blank = blankHeadwordExample(example, headword);
			if (blank) {
				sceneBlank = blank;
				break;
			}
		}
	}

	const branches =
		curated?.branches ??
		(local
			? buildLocalBranches(local, words, groups)
			: live
				? buildLiveBranches(live)
				: []);
	const choices =
		curated?.choices ??
		(sceneBlank
			? buildGenericChoices({
					headword,
					local,
					live,
					blank: sceneBlank,
					words,
					branches,
				})
			: []);

	const definitions = local
		? [{ label: local.pos, text: local.definition }]
		: (live?.senses.flatMap((sense) =>
				sense.definitions.map((d) => ({
					label: sense.partOfSpeech || undefined,
					text: d.text,
				})),
			) ?? []);
	const definition = curated?.plainDef ?? definitions[0]?.text ?? "";
	const otherWords =
		curated?.otherWords ??
		uniqueStrings([
			...(local?.synonyms ?? []),
			...(live ? liveSynonyms(live) : []),
		]).slice(0, 4);

	const roots: RootNode[] =
		curated?.roots ??
		(local?.origin
			? [
					{
						term: `${headword} — its story`,
						note: local.origin,
						example: examples[0],
					},
				]
			: live && live.etymology.length > 0
				? [
						{
							term: "Where it came from",
							note: live.etymology.join(" "),
							example: examples[0],
						},
					]
				: []);

	const firstPos = local?.pos ?? live?.senses[0]?.partOfSpeech ?? "";
	const eyebrow = local
		? local.isPhrasal
			? "phrasal verb · chunk it, don’t split it"
			: `${local.pos} · ${local.topic}`
		: firstPos
			? `${firstPos} · live entry`
			: "live entry";

	return {
		key: normalizeQuery(headword),
		headword,
		eyebrow,
		titleParts: curated?.titleParts ?? genericTitleParts(headword, local),
		syllables:
			curated?.syllables ?? headword.split(" ").map((form) => ({ form })),
		phonetic:
			local?.ipa ?? live?.phonetics.map((p) => p.text).filter(Boolean)[0],
		gloss: firstClause(definition),
		levelLabel:
			curated?.levelLabel ??
			(local
				? `${local.cefr} — ${levelPhrase(local.cefr)}`
				: "Live entry — wider English, just a search away"),
		definition,
		definitions,
		otherWords,
		sceneBlank,
		choices,
		hint: curated?.hint,
		markedExample:
			curated?.markedExample ??
			(sceneBlank
				? `${sceneBlank.before}${sceneBlank.answer}${sceneBlank.after}`
				: examples[0]),
		noticeTitle: curated?.noticeTitle ?? (local ? "A note on use" : undefined),
		noticeText: curated?.noticeText ?? local?.usageNote,
		story:
			curated?.story ??
			local?.origin ??
			(live && live.etymology.length > 0
				? live.etymology.join(" ")
				: undefined),
		collocations: curated?.collocations ?? local?.collocations ?? [],
		roots,
		branches,
		particles: curated?.particles ?? buildParticles(local, words),
		examples,
		richerExamples,
		sceneType: curated?.sceneType ?? (local?.isPhrasal ? "care" : "sprout"),
		sceneCaption: curated?.sceneCaption,
		builderSlots: curated?.builderSlots,
		sourceNote: live
			? "Live entry from that_word. Lexgrove-authored entries appear first when available."
			: undefined,
		local,
		live,
	};
}

function selectBranches(branches: BranchNode[]): BranchNode[] {
	const order: BranchKind[] = ["near", "contrast", "travels", "family"];
	const picked: BranchNode[] = [];
	const used = new Set<string>();
	let added = true;
	while (picked.length < 8 && added) {
		added = false;
		for (const kind of order) {
			const next = branches.find(
				(b) => b.kind === kind && !used.has(normalizeQuery(b.term)),
			);
			if (next) {
				picked.push(next);
				used.add(normalizeQuery(next.term));
				added = true;
				if (picked.length >= 8) break;
			}
		}
	}
	return picked;
}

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
						className="dict-mark"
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

function ListenPill({
	label,
	text,
	slow = false,
	onSpeak,
	className,
}: {
	label: string;
	text: string;
	slow?: boolean;
	onSpeak: (text: string, slow?: boolean) => void;
	className?: string;
}) {
	return (
		<button
			type="button"
			onClick={() => onSpeak(text, slow)}
			className={cn(
				"inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-[var(--primary)] shadow-sm transition hover:bg-muted",
				className,
			)}
		>
			{slow ? (
				<Turtle aria-hidden className="size-4" />
			) : (
				<Volume2 aria-hidden className="size-4" />
			)}
			{label}
		</button>
	);
}

function SceneArt({ type }: { type: SceneType }) {
	if (type === "sapling") {
		return (
			<svg
				viewBox="0 0 520 300"
				role="img"
				aria-label="Illustrated sapling scene"
				className="h-auto w-full"
			>
				<rect width="520" height="300" fill="#FBF6E4" />
				<circle cx="442" cy="56" r="30" fill="#F7DF95" />
				<path d="M0 252 Q130 214 260 244 T520 236 V300 H0 Z" fill="#C4E2D2" />
				<path
					d="M0 272 Q160 246 320 266 T520 262 V300 H0 Z"
					fill="#3F7D4A"
					opacity=".55"
				/>
				<path
					d="M262 248 C262 206 252 178 232 154"
					stroke="#7A5A34"
					strokeWidth="9"
					fill="none"
					strokeLinecap="round"
				/>
				<path
					d="M238 168 C214 150 196 148 176 158 C192 178 216 180 238 168Z"
					fill="#3F7D4A"
				/>
				<path
					d="M232 152 C250 132 268 128 288 134 C276 156 254 162 232 152Z"
					fill="#8CC084"
				/>
				<path
					d="M262 248 C276 214 292 196 314 182"
					stroke="#7A5A34"
					strokeWidth="7"
					fill="none"
					strokeLinecap="round"
				/>
				<path
					d="M312 196 C334 182 354 180 372 188 C360 208 336 212 312 196Z"
					fill="#3F7D4A"
				/>
			</svg>
		);
	}
	if (type === "door") {
		return (
			<svg
				viewBox="0 0 520 300"
				role="img"
				aria-label="Illustrated doorway scene"
				className="h-auto w-full"
			>
				<rect width="520" height="300" fill="#FBF6E4" />
				<circle cx="70" cy="58" r="26" fill="#F7DF95" />
				<path d="M0 256 Q260 228 520 252 V300 H0 Z" fill="#C4E2D2" />
				<rect x="216" y="86" width="96" height="168" rx="10" fill="#7A5A34" />
				<rect x="230" y="100" width="68" height="62" rx="6" fill="#F7DF95" />
				<circle cx="294" cy="180" r="6" fill="#F7DF95" />
				<path
					d="M150 254 q-14 -44 8 -66"
					stroke="#3F7D4A"
					strokeWidth="6"
					fill="none"
					strokeLinecap="round"
				/>
				<path
					d="M370 254 q14 -44 -8 -66"
					stroke="#3F7D4A"
					strokeWidth="6"
					fill="none"
					strokeLinecap="round"
				/>
				<path
					d="M264 44 l5 14 14 2 -11 9 3 14 -12 -7 -12 7 3 -14 -11 -9 14 -2z"
					fill="#B2793F"
				/>
			</svg>
		);
	}
	if (type === "care") {
		return (
			<svg
				viewBox="0 0 520 300"
				role="img"
				aria-label="Illustrated care scene"
				className="h-auto w-full"
			>
				<rect width="520" height="300" fill="#FBF6E4" />
				<circle cx="452" cy="56" r="28" fill="#F7DF95" />
				<path d="M0 256 Q260 230 520 252 V300 H0 Z" fill="#C4E2D2" />
				<path
					d="M84 252 v-58 h84 v58"
					fill="#FFFDF6"
					stroke="#B2793F"
					strokeWidth="4"
				/>
				<path
					d="M74 196 L126 158 L178 196"
					fill="none"
					stroke="#B2793F"
					strokeWidth="6"
					strokeLinecap="round"
				/>
				<rect x="116" y="216" width="22" height="38" fill="#7A5A34" />
				<circle cx="330" cy="150" r="17" fill="#F3C7A6" />
				<path
					d="M330 167 v52"
					stroke="#3F7D4A"
					strokeWidth="9"
					strokeLinecap="round"
				/>
				<path
					d="M330 186 l-24 20 M330 186 l24 20"
					stroke="#3F7D4A"
					strokeWidth="8"
					strokeLinecap="round"
				/>
				<path
					d="M330 219 v34 M330 253 l-18 22 M330 253 l18 22"
					stroke="#2F6239"
					strokeWidth="8"
					strokeLinecap="round"
				/>
				<circle cx="402" cy="196" r="13" fill="#F3C7A6" />
				<path
					d="M402 209 v40"
					stroke="#8CC084"
					strokeWidth="8"
					strokeLinecap="round"
				/>
				<path d="M452 286 q4 -26 16 -34 q-2 14 -16 34" fill="#3F7D4A" />
			</svg>
		);
	}
	return (
		<svg
			viewBox="0 0 520 300"
			role="img"
			aria-label="Illustrated sprout scene"
			className="h-auto w-full"
		>
			<rect width="520" height="300" fill="#FBF6E4" />
			<circle cx="442" cy="56" r="30" fill="#F7DF95" />
			<path d="M0 252 Q130 214 260 244 T520 236 V300 H0 Z" fill="#C4E2D2" />
			<path
				d="M0 272 Q160 246 320 266 T520 262 V300 H0 Z"
				fill="#3F7D4A"
				opacity=".55"
			/>
			<path
				d="M260 248 C260 210 260 190 260 164"
				stroke="#3F7D4A"
				strokeWidth="9"
				fill="none"
				strokeLinecap="round"
			/>
			<path
				d="M260 190 C232 178 214 162 208 138 C236 142 254 162 260 190Z"
				fill="#3F7D4A"
			/>
			<path
				d="M260 178 C288 164 306 148 312 124 C284 128 266 150 260 178Z"
				fill="#8CC084"
			/>
		</svg>
	);
}

function PlantPanel({
	model,
	lang,
	onLangChange,
	translationText,
	onSpeak,
	onGuess,
}: {
	model: EncounterModel;
	lang: string;
	onLangChange: (value: string) => void;
	translationText?: string;
	onSpeak: (text: string, slow?: boolean) => void;
	onGuess: () => void;
}) {
	const hasChoices = model.choices.length > 0 && Boolean(model.sceneBlank);
	const [selected, setSelected] = useState<string | undefined>(undefined);
	const [wrongCount, setWrongCount] = useState(0);
	const [revealed, setRevealed] = useState(!hasChoices);
	const [feedback, setFeedback] = useState("");
	const [showTranslation, setShowTranslation] = useState(false);
	const langMeta = LANGUAGES.find((l) => l.code === lang);

	function pick(choice: Choice) {
		if (revealed) return;
		setSelected(choice.text);
		if (choice.correct) {
			setRevealed(true);
			setFeedback(choice.say ?? "Yes — that fits the scene.");
			onGuess();
		} else {
			setWrongCount((c) => c + 1);
			setFeedback(
				choice.say ??
					"Not quite. Read the scene again and think about what is happening.",
			);
		}
	}

	function reveal() {
		setRevealed(true);
		setFeedback("");
		onGuess();
	}

	return (
		<div className="grid gap-5 lg:grid-cols-[1.12fr_0.88fr]">
			<div className="dict-card">
				<h3 className="font-display text-2xl font-semibold tracking-tight">
					First, picture the scene
				</h3>
				<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
					Words learned from a guess + a picture stick better than words read in
					a list. Have a go — there are no wrong ways to start.
				</p>
				{model.sceneBlank ? (
					<p className="mt-4 font-display text-xl leading-relaxed">
						{model.sceneBlank.before}
						{revealed ? (
							<mark className="dict-mark">{model.sceneBlank.answer}</mark>
						) : (
							<span className="dict-blank" aria-hidden="true">
								&nbsp;
							</span>
						)}
						{model.sceneBlank.after}
					</p>
				) : null}
				{hasChoices ? (
					<div className="mt-4 grid gap-2.5">
						{model.choices.map((choice) => {
							const isSelected = selected === choice.text;
							const stateClass =
								revealed && choice.correct
									? "dict-choice--correct"
									: isSelected && !revealed
										? "dict-choice--wrong"
										: "";
							return (
								<button
									key={choice.text}
									type="button"
									className={cn("dict-choice", stateClass)}
									disabled={revealed}
									onClick={() => pick(choice)}
								>
									<span>{choice.text}</span>
									<span className="text-xs font-semibold text-muted-foreground">
										{revealed && choice.correct ? "fits the scene" : "my guess"}
									</span>
								</button>
							);
						})}
					</div>
				) : null}
				<p
					aria-live="polite"
					className={cn(
						"mt-3 min-h-5 text-sm font-semibold",
						revealed ? "text-[var(--primary)]" : "text-[var(--destructive)]",
					)}
				>
					{feedback}
				</p>
				{wrongCount > 0 && !revealed ? (
					<div className="mt-1 flex flex-wrap items-center gap-3">
						{model.hint ? (
							<span className="text-sm text-muted-foreground">
								{model.hint}
							</span>
						) : null}
						<button
							type="button"
							onClick={reveal}
							className="text-sm font-bold text-[var(--primary)] underline-offset-4 hover:underline"
						>
							Show the meaning
						</button>
					</div>
				) : null}

				{revealed ? (
					<div className="mt-5 border-t border-dashed border-[var(--border)] pt-5">
						<p className="font-display text-2xl leading-snug">
							{model.definition}
						</p>
						{model.definitions.length > 1 ? (
							<ol className="mt-3 space-y-2">
								{model.definitions.slice(1).map((d, i) => (
									<li
										key={d.text.slice(0, 48)}
										className="flex gap-3 text-sm leading-relaxed"
									>
										<span className="font-display font-bold text-[var(--primary)]">
											{i + 2}.
										</span>
										<span>
											{d.label ? <b>{d.label}: </b> : null}
											{d.text}
										</span>
									</li>
								))}
							</ol>
						) : null}
						{model.otherWords.length > 0 ? (
							<p className="mt-3 text-sm text-muted-foreground">
								In other words:{" "}
								<b className="text-foreground">
									{model.otherWords.join(" · ")}
								</b>
							</p>
						) : null}
						{model.markedExample ? (
							<p className="mt-3 font-display text-lg italic leading-relaxed">
								“
								<HighlightedWord
									text={model.markedExample}
									headword={model.headword}
								/>
								”
							</p>
						) : null}
						{model.noticeText ? (
							<div className="mt-4 rounded-r-2xl border-l-4 border-[var(--accent)] bg-[var(--muted)] p-4">
								<b>{model.noticeTitle ?? "A note on use"}</b>
								<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
									{model.noticeText}
								</p>
							</div>
						) : null}
						{model.story ? (
							<div className="mt-4 rounded-r-2xl border-l-4 border-[var(--primary)] bg-[var(--muted)] p-4">
								<b>The word’s story</b>
								<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
									{model.story}
								</p>
							</div>
						) : null}
						{model.collocations.length > 0 ? (
							<div className="mt-5">
								<p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground">
									It travels with
								</p>
								<div className="mt-2 flex flex-wrap gap-2">
									{model.collocations.map((c) => (
										<button
											key={c}
											type="button"
											onClick={() => onSpeak(c)}
											className="rounded-full bg-[var(--muted)] px-3.5 py-1.5 text-sm font-semibold transition hover:bg-[var(--accent)]"
										>
											{c}
										</button>
									))}
								</div>
							</div>
						) : null}
						<div className="mt-5 flex flex-wrap items-center gap-3">
							<button
								type="button"
								onClick={() => setShowTranslation((v) => !v)}
								aria-expanded={showTranslation}
								className="rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-sm font-bold text-[var(--primary)] transition hover:bg-[var(--muted)]"
							>
								{showTranslation
									? "Hide the translation"
									: "Peek at the translation"}
							</button>
							{showTranslation ? (
								translationText ? (
									<span className="text-base">
										<b>{translationText}</b>{" "}
										<span className="text-sm text-muted-foreground">
											({langMeta?.label ?? lang})
										</span>
									</span>
								) : (
									<span className="text-sm text-muted-foreground">
										No {langMeta?.label.toLowerCase() ?? lang} translation for
										this word yet — the scene and example still carry the
										meaning.
									</span>
								)
							) : (
								<span className="text-sm text-muted-foreground">
									A crutch, not a home.
								</span>
							)}
						</div>
						{showTranslation ? (
							<div className="mt-3 max-w-xs">
								<Label htmlFor="dict-lang">Translation language</Label>
								<Select
									id="dict-lang"
									value={lang}
									onChange={(e) => onLangChange(e.target.value)}
									className="mt-1.5"
								>
									{LANGUAGES.map((l) => (
										<option key={l.code} value={l.code}>
											{l.label}
										</option>
									))}
								</Select>
							</div>
						) : null}
						{model.sourceNote ? (
							<p className="mt-4 text-xs text-muted-foreground">
								{model.sourceNote}
							</p>
						) : null}
					</div>
				) : null}
			</div>
			<div>
				<div className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-soft)]">
					<SceneArt type={model.sceneType} />
				</div>
				<p className="mt-2 text-center text-sm italic leading-relaxed text-muted-foreground">
					{model.sceneCaption ??
						`Notice how “${model.headword}” works in this sentence.`}
				</p>
				<div className="dict-card mt-4">
					<h3 className="font-display text-lg font-semibold">
						Why guess first?
					</h3>
					<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
						Your brain keeps what it works a little for. One small effort now
						beats reading the answer five times — and “planting” the word brings
						it back in a short practice later, right when you’re about to forget
						it.
					</p>
				</div>
			</div>
		</div>
	);
}

interface InspectorState {
	term: string;
	kindLabel: string;
	note: string;
	example?: string;
}

function GrowPanel({
	model,
	words,
	onLookup,
	onSpeak,
	onBranches,
}: {
	model: EncounterModel;
	words: WordEntry[];
	onLookup: (term: string) => void;
	onSpeak: (text: string, slow?: boolean) => void;
	onBranches: () => void;
}) {
	const visibleBranches = selectBranches(model.branches);
	const firstBranch = visibleBranches[0] ?? model.branches[0];
	const initialInspector: InspectorState | undefined = firstBranch
		? {
				term: firstBranch.term,
				kindLabel: BRANCH_LABELS[firstBranch.kind],
				note: firstBranch.note ?? `A close neighbour for “${model.headword}”.`,
				example: firstBranch.example,
			}
		: model.roots[0]
			? {
					term: model.roots[0].term,
					kindLabel: "Root · where it came from",
					note: model.roots[0].note,
					example: model.roots[0].example,
				}
			: undefined;
	const [inspector, setInspector] = useState<InspectorState | undefined>(
		initialInspector,
	);
	const [activeParticle, setActiveParticle] = useState(0);
	const particle = model.particles[activeParticle] ?? model.particles[0];
	const inspectorWord = inspector
		? localWordForTerm(words, inspector.term)
		: undefined;

	function openBranch(branch: BranchNode) {
		setInspector({
			term: branch.term,
			kindLabel: BRANCH_LABELS[branch.kind],
			note: branch.note ?? `A close neighbour for “${model.headword}”.`,
			example: branch.example,
		});
		onBranches();
	}

	function openRoot(root: RootNode) {
		setInspector({
			term: root.term,
			kindLabel: "Root · where it came from",
			note: root.note,
			example: root.example,
		});
		onBranches();
	}

	return (
		<div>
			<p className="mb-4 text-[15px] leading-relaxed text-muted-foreground">
				Words grow through their branches, not as lists. Tap any neighbouring
				branch to feel the difference between close meanings — that noticing is
				where real vocabulary grows.
			</p>
			<div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
				<div>
					<div className="dict-map">
						<svg
							className="dict-map-lines"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							{visibleBranches.map((branch, i) => {
								const pos = BRANCH_POSITIONS[i] ?? BRANCH_POSITIONS[0];
								if (!pos) return null;
								return (
									<line
										key={branch.term}
										x1="50"
										y1="50"
										x2={pos.x}
										y2={pos.y}
										stroke="var(--muted-foreground)"
										strokeWidth="0.35"
										strokeDasharray="1.4 1.2"
										opacity="0.55"
										vectorEffect="non-scaling-stroke"
									/>
								);
							})}
						</svg>
						{visibleBranches.map((branch, i) => {
							const pos = BRANCH_POSITIONS[i] ?? BRANCH_POSITIONS[0];
							if (!pos) return null;
							return (
								<button
									key={branch.term}
									type="button"
									onClick={() => openBranch(branch)}
									style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
									className={cn(
										"dict-node",
										`dict-node--${branch.kind}`,
										inspector?.term === branch.term && "dict-node--selected",
									)}
								>
									{branch.term}
								</button>
							);
						})}
						<div className="dict-center-node">
							<div className="font-display text-lg font-bold leading-tight">
								{model.headword}
							</div>
							<div className="text-[9px] font-extrabold uppercase tracking-[0.14em] opacity-80">
								The word you met
							</div>
						</div>
						{visibleBranches.length === 0 ? (
							<p className="absolute inset-x-6 bottom-5 text-center text-sm text-muted-foreground">
								No branches mapped for this entry yet.
							</p>
						) : null}
					</div>
					<div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
						<span>
							<i className="mr-1.5 inline-block size-2.5 rounded-full bg-[#c4e2d2]" />
							near in meaning
						</span>
						<span>
							<i className="mr-1.5 inline-block size-2.5 rounded-full bg-[#f3c7a6]" />
							opposite / contrast
						</span>
						<span>
							<i className="mr-1.5 inline-block size-2.5 rounded-full bg-[#f7df95]" />
							travels with it
						</span>
						<span>
							<i className="mr-1.5 inline-block size-2.5 rounded-full bg-[#dce8df]" />
							same family
						</span>
					</div>
					{model.roots.length > 0 ? (
						<div className="dict-roots">
							<p className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.13em] text-[#8a6b42] dark:text-[#d9a45f]">
								Below the surface · its roots
							</p>
							<div className="flex flex-wrap gap-2">
								{model.roots.map((root) => (
									<button
										key={root.term}
										type="button"
										onClick={() => openRoot(root)}
										className="dict-root-chip"
									>
										{root.term}
									</button>
								))}
							</div>
						</div>
					) : null}
				</div>
				<div className="dict-card" aria-live="polite">
					<span className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-[var(--warning)]">
						{inspector?.kindLabel ?? "Branches"}
					</span>
					<h3 className="mt-1 font-display text-2xl font-semibold tracking-tight">
						{inspector?.term ?? model.headword}
					</h3>
					<p className="mt-2 text-sm leading-relaxed text-muted-foreground">
						{inspector?.note ?? model.definition}
					</p>
					{inspector?.example ? (
						<p className="mt-3 font-display text-base italic leading-relaxed">
							“
							<HighlightedWord
								text={inspector.example}
								headword={inspector.term}
							/>
							”
						</p>
					) : null}
					<div className="mt-4 flex flex-wrap gap-2">
						<ListenPill
							label="Hear it"
							text={inspector?.term ?? model.headword}
							onSpeak={onSpeak}
						/>
						{inspectorWord &&
						normalizeQuery(inspectorWord.headword) !==
							normalizeQuery(model.headword) ? (
							<Button
								type="button"
								variant="outline"
								onClick={() => onLookup(inspectorWord.headword)}
							>
								Look it up
							</Button>
						) : null}
					</div>
				</div>
			</div>
			{model.particles.length > 1 && particle ? (
				<div className="dict-card mt-5">
					<h3 className="font-display text-2xl font-semibold tracking-tight">
						The particle playground
					</h3>
					<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
						Same little verb, different particles, different worlds. Swap one
						ending and watch the meaning morph — this is how phrasal verbs stop
						being scary.
					</p>
					<div className="mt-3 flex flex-wrap gap-2">
						{model.particles.map((p, i) => (
							<button
								key={p.phrase}
								type="button"
								onClick={() => setActiveParticle(i)}
								aria-pressed={activeParticle === i}
								className={cn(
									"rounded-full border px-4 py-2 text-sm font-bold transition",
									activeParticle === i
										? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
										: "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]",
								)}
							>
								{p.phrase}
							</button>
						))}
					</div>
					<div
						className="mt-4 flex flex-wrap items-center gap-3"
						aria-live="polite"
					>
						<p className="text-[15px] leading-relaxed">
							<b>{particle.phrase}</b> — {particle.meaning}
							{particle.example ? (
								<span className="italic text-muted-foreground">
									{" "}
									“{particle.example}”
								</span>
							) : null}
						</p>
						<ListenPill
							label="Hear it"
							text={particle.phrase}
							onSpeak={onSpeak}
						/>
					</div>
				</div>
			) : null}
		</div>
	);
}

function ReapPanel({
	model,
	missionDone,
	onSpeak,
	onSentence,
}: {
	model: EncounterModel;
	missionDone: Partial<Record<MissionStep, boolean>>;
	onSpeak: (text: string, slow?: boolean) => void;
	onSentence: () => void;
}) {
	const [level, setLevel] = useState<"everyday" | "richer">("everyday");
	const [feedback, setFeedback] = useState("");
	const examples =
		level === "everyday"
			? model.examples
			: model.richerExamples.length > 0
				? model.richerExamples
				: model.examples;
	const audioPhonetics = model.live?.phonetics.filter((p) => p.audio) ?? [];
	const doneCount = MISSION_STEPS.filter((s) => missionDone[s.id]).length;

	return (
		<div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
			<div>
				<div className="dict-card">
					<h3 className="font-display text-2xl font-semibold tracking-tight">
						See it at work
					</h3>
					<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
						Everyday sentences first. Richer ones when you’re ready.
					</p>
					<div className="mt-3 inline-flex rounded-full border border-[var(--border)] bg-[var(--muted)] p-1">
						{(["everyday", "richer"] as const).map((value) => (
							<button
								key={value}
								type="button"
								aria-pressed={level === value}
								onClick={() => setLevel(value)}
								className={cn(
									"min-h-9 rounded-full px-4 text-sm font-bold capitalize transition",
									level === value
										? "bg-[var(--card)] text-foreground shadow-sm"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{value}
							</button>
						))}
					</div>
					{examples.length > 0 ? (
						<ul className="mt-4 space-y-3">
							{examples.map((ex) => (
								<li key={ex} className="flex items-start gap-3">
									<p className="flex-1 font-display text-lg italic leading-relaxed">
										“<HighlightedWord text={ex} headword={model.headword} />”
									</p>
									<button
										type="button"
										onClick={() => onSpeak(ex)}
										aria-label={`Listen: ${ex}`}
										className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--primary)] transition hover:bg-[var(--muted)]"
									>
										<Volume2 aria-hidden className="size-4" />
									</button>
								</li>
							))}
						</ul>
					) : (
						<p className="mt-3 text-sm text-muted-foreground">
							No example sentences for this entry yet.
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
					<div className="mt-5 grid gap-3 sm:grid-cols-2">
						<a
							href={youglishUrl(model.headword)}
							target="_blank"
							rel="noreferrer noopener"
							className="dict-video-card bg-[#c4e2d2] text-[#25322f]"
						>
							<span>
								<span className="block font-bold">
									Hear “{model.headword}” in real clips
								</span>
								<span className="block text-sm opacity-75">
									Real speakers · YouGlish
								</span>
							</span>
							<Clapperboard aria-hidden className="size-6 shrink-0" />
						</a>
						{model.local ? (
							<Link
								href={`/library/${model.local.id}`}
								className="dict-video-card bg-[#f7df95] text-[#25322f]"
							>
								<span>
									<span className="block font-bold">
										Open the full Lexgrove entry
									</span>
									<span className="block text-sm opacity-75">
										Collocations, usage and study
									</span>
								</span>
								<ExternalLink aria-hidden className="size-5 shrink-0" />
							</Link>
						) : (
							<a
								href={twordEntryUrl(model.headword)}
								target="_blank"
								rel="noreferrer noopener"
								className="dict-video-card bg-[#f7df95] text-[#25322f]"
							>
								<span>
									<span className="block font-bold">
										Open the that_word entry
									</span>
									<span className="block text-sm opacity-75">
										Full live entry
									</span>
								</span>
								<ExternalLink aria-hidden className="size-5 shrink-0" />
							</a>
						)}
					</div>
					<p className="mt-3 text-xs text-muted-foreground">
						Video clips open on YouGlish, where real speakers use the word in
						context.
					</p>
				</div>

				<div className="dict-card mt-5">
					<h3 className="font-display text-2xl font-semibold tracking-tight">
						Make it yours
					</h3>
					<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
						A sentence you build yourself is a memory hook no dictionary can
						give you. Tap the pieces, then say it out loud.
					</p>
					{model.builderSlots ? (
						<CuratedBuilder
							model={model}
							onSpeak={onSpeak}
							onSentence={onSentence}
						/>
					) : (
						<FreeBuilder
							model={model}
							feedback={feedback}
							setFeedback={setFeedback}
							onSpeak={onSpeak}
							onSentence={onSentence}
						/>
					)}
				</div>
			</div>
			<div>
				<div className="dict-card">
					<h3 className="font-display text-xl font-semibold tracking-tight">
						Today’s little mission
					</h3>
					<p className="mt-1 text-sm text-muted-foreground">
						Five tiny moves. Each one makes the word more yours.
					</p>
					<ul className="dict-mission mt-3">
						{MISSION_STEPS.map((step) => (
							<li key={step.id} data-done={Boolean(missionDone[step.id])}>
								<span className="dict-tick" aria-hidden>
									✓
								</span>
								<span>{step.label}</span>
							</li>
						))}
					</ul>
					<div
						className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--muted)]"
						role="progressbar"
						aria-valuemin={0}
						aria-valuemax={5}
						aria-valuenow={doneCount}
						aria-label="Mission progress"
					>
						<div
							className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
							style={{ width: `${(doneCount / MISSION_STEPS.length) * 100}%` }}
						/>
					</div>
					<p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
						{doneCount === MISSION_STEPS.length
							? "All five — this word is planted and growing."
							: `${doneCount} of 5 — start with the scene. No timers, no red pens.`}
					</p>
				</div>
				<div className="dict-card mt-4">
					<h3 className="font-display text-lg font-semibold">
						Growing, not memorising
					</h3>
					<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
						Planted words come back in short, friendly practice sessions — a
						little like watering. You’ll meet{" "}
						<b className="text-foreground">{model.headword}</b> again just
						before it would fade, inside a real sentence, not a test.
					</p>
				</div>
			</div>
		</div>
	);
}

function CuratedBuilder({
	model,
	onSpeak,
	onSentence,
}: {
	model: EncounterModel;
	onSpeak: (text: string, slow?: boolean) => void;
	onSentence: () => void;
}) {
	const slots = model.builderSlots ?? [];
	const [picks, setPicks] = useState<number[]>(() => slots.map(() => 0));
	const sentence = slots
		.map((slot, i) => slot[picks[i] ?? 0] ?? slot[0] ?? "")
		.join(" ")
		.trim();

	function choose(slotIndex: number, optionIndex: number) {
		setPicks((prev) =>
			prev.map((pick, i) => (i === slotIndex ? optionIndex : pick)),
		);
	}

	function shuffle() {
		setPicks(
			slots.map((slot) => Math.floor(Math.random() * Math.max(1, slot.length))),
		);
	}

	return (
		<div className="mt-4">
			<p className="font-display text-xl leading-relaxed" aria-live="polite">
				{slots.map((slot, i) => {
					const selected = slot[picks[i] ?? 0] ?? slot[0] ?? "";
					return (
						<span
							key={`${slot.join("|")}::${selected}`}
							className="dict-builder-slot"
						>
							{selected}
							{i < slots.length - 1 ? " " : ""}
						</span>
					);
				})}
			</p>
			<div className="mt-3 grid gap-3">
				{slots.map((slot, slotIndex) => (
					<div
						key={`${model.key}-${slot.join("|")}`}
						className="flex flex-wrap gap-2"
					>
						{slot.map((option, optionIndex) => (
							<button
								key={option}
								type="button"
								aria-pressed={(picks[slotIndex] ?? 0) === optionIndex}
								onClick={() => choose(slotIndex, optionIndex)}
								className={cn(
									"rounded-full border px-3.5 py-1.5 text-sm font-bold transition",
									(picks[slotIndex] ?? 0) === optionIndex
										? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
										: "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]",
								)}
							>
								{option}
							</button>
						))}
					</div>
				))}
			</div>
			<div className="mt-4 flex flex-wrap gap-2">
				<ListenPill
					label="Say my sentence"
					text={sentence}
					onSpeak={(text, slow) => {
						onSpeak(text, slow);
						onSentence();
					}}
				/>
				<Button type="button" variant="outline" onClick={shuffle}>
					<RefreshCw aria-hidden /> Mix the pieces
				</Button>
			</div>
		</div>
	);
}

function FreeBuilder({
	model,
	feedback,
	setFeedback,
	onSpeak,
	onSentence,
}: {
	model: EncounterModel;
	feedback: string;
	setFeedback: (value: string) => void;
	onSpeak: (text: string, slow?: boolean) => void;
	onSentence: () => void;
}) {
	const [sentence, setSentence] = useState("");
	const bank = uniqueStrings([
		...model.collocations,
		...model.branches.filter((b) => b.kind === "near").map((b) => b.term),
		...model.otherWords,
	]).slice(0, 7);
	const hasHeadword = highlightHeadword(sentence, model.headword).some(
		(seg) => seg.hit,
	);
	const wordCount = sentence.trim().split(/\s+/).filter(Boolean).length;
	const valid = hasHeadword && wordCount >= 4;

	function appendTerm(term: string) {
		setSentence((prev) => {
			const trimmed = prev.trim();
			if (!trimmed) return term;
			if (normalizeQuery(trimmed).includes(normalizeQuery(term))) return prev;
			return `${trimmed} ${term}`;
		});
		setFeedback("");
	}

	function saySentence() {
		if (!valid) {
			setFeedback(
				`Add “${model.headword}” and a few more words so the sentence is really yours.`,
			);
			return;
		}
		setFeedback("");
		onSpeak(sentence.trim());
		onSentence();
	}

	return (
		<div className="mt-4">
			<Label htmlFor={`builder-${model.key}`}>
				Your sentence with “{model.headword}”
			</Label>
			<Textarea
				id={`builder-${model.key}`}
				value={sentence}
				onChange={(e) => {
					setSentence(e.target.value);
					setFeedback("");
				}}
				placeholder={`I … ${model.headword} … because …`}
				className="mt-1.5 min-h-20"
			/>
			{bank.length > 0 ? (
				<div className="mt-3">
					<p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
						Helpful pieces
					</p>
					<div className="mt-2 flex flex-wrap gap-2">
						{bank.map((term) => (
							<button
								key={term}
								type="button"
								onClick={() => appendTerm(term)}
								className="rounded-full bg-[var(--muted)] px-3.5 py-1.5 text-sm font-bold transition hover:bg-[var(--accent)]"
							>
								{term}
							</button>
						))}
					</div>
				</div>
			) : null}
			<p
				aria-live="polite"
				className="mt-2 min-h-5 text-sm font-semibold text-[var(--destructive)]"
			>
				{feedback}
			</p>
			<div className="mt-2 flex flex-wrap gap-2">
				<ListenPill
					label="Say my sentence"
					text={sentence}
					onSpeak={() => saySentence()}
				/>
			</div>
		</div>
	);
}

function StatusPanel({
	title,
	text,
	children,
}: {
	title: string;
	text?: string;
	children?: React.ReactNode;
}) {
	return (
		<section className="dict-card mt-2 text-center">
			<h2 className="font-display text-2xl font-semibold">{title}</h2>
			{text ? (
				<p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
					{text}
				</p>
			) : null}
			{children ? (
				<div className="mt-4 flex flex-wrap justify-center gap-2">
					{children}
				</div>
			) : null}
		</section>
	);
}

export function DictionaryClient({
	initialQuery,
	initialTab = "plant",
}: {
	initialQuery: string;
	initialTab?: JourneyTab;
}) {
	const words = useAllWords();
	const { profile, state, toggleMyCollection } = useStore();
	const router = useRouter();
	const [input, setInput] = useState(initialQuery);
	const [tab, setTab] = useState<JourneyTab>(initialTab);
	const [lang, setLang] = useState(profile?.nativeLanguage ?? "es");
	const [live, setLive] = useState<LiveState>({ status: "idle" });
	const [retryNonce, setRetryNonce] = useState(0);
	const [livePlanted, setLivePlanted] = useState<string[]>([]);
	const [missionByTerm, setMissionByTerm] = useState<{
		term: string;
		done: Partial<Record<MissionStep, boolean>>;
	}>({ term: "", done: {} });
	const abortRef = useRef<AbortController | null>(null);
	const fetchedRef = useRef<string>("");
	const liveGardenLoadedRef = useRef(false);

	const routeTerm = normalizeQuery(initialQuery);
	const isExampleOnly = !routeTerm;
	const term = routeTerm || "look after";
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

	useEffect(() => {
		try {
			const raw = window.localStorage.getItem(LIVE_GARDEN_KEY);
			if (raw) {
				const parsed: unknown = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					setLivePlanted(
						parsed.filter((v): v is string => typeof v === "string"),
					);
				}
			}
		} catch {
			/* localStorage unavailable */
		}
		liveGardenLoadedRef.current = true;
	}, []);

	useEffect(() => {
		if (!liveGardenLoadedRef.current) return;
		try {
			window.localStorage.setItem(LIVE_GARDEN_KEY, JSON.stringify(livePlanted));
		} catch {
			/* quota */
		}
	}, [livePlanted]);

	useEffect(() => {
		void retryNonce;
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
	}, [term, local, retryNonce]);

	const model = useMemo(
		() =>
			buildEncounter({
				local,
				live: local ? undefined : liveEntry,
				words,
				groups: localGroups,
			}),
		[local, liveEntry, words, localGroups],
	);
	const modelKey = model?.key ?? term;
	const missionDone = missionByTerm.term === modelKey ? missionByTerm.done : {};
	const gardenCount = state.myCollection.length + livePlanted.length;
	const planted = model
		? model.local
			? state.myCollection.includes(model.local.id)
			: livePlanted.includes(normalizeQuery(model.headword))
		: false;

	const langMeta = LANGUAGES.find((l) => l.code === lang);
	const translationText = model?.local
		? model.local.translations[lang as LanguageCode]
		: model
			? CURATED[normalizeQuery(model.headword)]?.translations?.[
					lang as LanguageCode
				]
			: undefined;

	const view: "ready" | "loading" | "error" | "notfound" = model
		? "ready"
		: live.status === "error" && live.query === term
			? "error"
			: liveReady
				? "notfound"
				: "loading";

	function markMission(step: MissionStep) {
		setMissionByTerm((prev) => {
			const base = prev.term === modelKey ? prev.done : {};
			if (base[step]) return prev;
			return { term: modelKey, done: { ...base, [step]: true } };
		});
	}

	function speakText(text: string, slow = false) {
		markMission("listen");
		if (typeof window === "undefined" || !("speechSynthesis" in window)) {
			toast.error("Speech is not supported in this browser.");
			return;
		}
		try {
			const utterance = new SpeechSynthesisUtterance(text);
			utterance.lang = "en-US";
			utterance.rate = slow ? 0.62 : 0.92;
			const voices = window.speechSynthesis.getVoices();
			const english =
				voices.find((v) => v.lang?.toLowerCase().startsWith("en")) ?? voices[0];
			if (english) utterance.voice = english;
			window.speechSynthesis.cancel();
			window.speechSynthesis.speak(utterance);
		} catch {
			toast.error("Audio isn’t available right now.");
		}
	}

	function lookup(raw: string) {
		const q = normalizeQuery(raw).slice(0, 64);
		if (!q) return;
		setInput(q);
		setTab("plant");
		router.replace(`/dictionary?q=${encodeURIComponent(q)}`, {
			scroll: false,
		});
	}

	function randomWord(exclude?: string) {
		const pool = words.filter(
			(w) => normalizeQuery(w.headword) !== normalizeQuery(exclude ?? ""),
		);
		const pick = pool[Math.floor(Math.random() * pool.length)];
		if (pick) lookup(pick.headword);
	}

	function togglePlant() {
		if (!model) return;
		if (model.local) {
			const wasPlanted = planted;
			toggleMyCollection(model.local.id);
			if (!wasPlanted) markMission("plant");
			toast.success(
				wasPlanted
					? `Removed “${model.headword}” from your garden`
					: `Planted “${model.headword}” — it will return in practice, just in time`,
			);
			return;
		}
		const key = normalizeQuery(model.headword);
		const wasPlanted = livePlanted.includes(key);
		setLivePlanted((prev) =>
			wasPlanted ? prev.filter((v) => v !== key) : [...prev, key],
		);
		if (!wasPlanted) markMission("plant");
		toast.success(
			wasPlanted
				? `Removed “${model.headword}” from your garden`
				: `Planted “${model.headword}” in your dictionary garden`,
		);
	}

	function retryLive() {
		fetchedRef.current = "";
		setLive({ status: "idle" });
		setRetryNonce((n) => n + 1);
	}

	return (
		<main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
			<section className="grid items-stretch gap-6 lg:grid-cols-[1.08fr_0.92fr]">
				<div>
					<p className="dict-eyebrow">For curious language learners</p>
					<h1 className="dict-title">
						Give a word a little time.
						<br />
						<em>Watch it come to life.</em>
					</h1>
					<p className="max-w-xl text-[17px] leading-relaxed text-muted-foreground">
						Start with a word.
						<br />
						Leave with a <b className="text-foreground">scene in your mind</b>,{" "}
						<b className="text-foreground">its sound in your ear</b>, and{" "}
						<b className="text-foreground">sentences of your own</b>.
						<br />
						That’s how words take root and your vocabulary grows.
					</p>
					<form
						onSubmit={(e) => {
							e.preventDefault();
							lookup(input);
						}}
						className="mt-6 flex max-w-xl gap-2.5"
					>
						<label htmlFor="dict-q" className="sr-only">
							Search for a word
						</label>
						<div className="relative flex-1">
							<Search
								aria-hidden
								className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								id="dict-q"
								list="lexgrove-headwords"
								value={input}
								onChange={(e) => setInput(e.target.value)}
								placeholder="Wondering about a word? Try “resilient”…"
								autoComplete="off"
								className="h-14 rounded-full pl-11 text-base shadow-[var(--shadow-soft)]"
							/>
							<datalist id="lexgrove-headwords">
								{words.map((w) => (
									<option key={w.id} value={w.headword} />
								))}
							</datalist>
						</div>
						<Button
							type="submit"
							className="h-14 shrink-0 rounded-full px-6 text-base"
						>
							Look it up
						</Button>
					</form>
					<div className="mt-4 flex flex-wrap gap-2">
						<button
							type="button"
							className="dict-chip"
							onClick={() => lookup("look after")}
						>
							look after
						</button>
						<button
							type="button"
							className="dict-chip"
							onClick={() => lookup("resilient")}
						>
							resilient
						</button>
						<button
							type="button"
							className="dict-chip"
							onClick={() => lookup("serendipity")}
						>
							serendipity
						</button>
						<button
							type="button"
							className="dict-chip"
							onClick={() => randomWord(model?.headword)}
						>
							Surprise me ↻
						</button>
					</div>
				</div>
				<aside
					className="dict-card relative flex flex-col gap-3 overflow-hidden"
					aria-label="Inside the dictionary"
				>
					<span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--warning)]">
						Inside the dictionary
					</span>
					<h2 className="font-display text-3xl font-semibold leading-tight tracking-tight">
						The whole word,
						<br />
						around your search.
					</h2>
					<p className="text-[15px] leading-relaxed text-muted-foreground">
						Senses in plain English, the word’s story, neighbours and opposites,
						real voices — wrapped around whichever word you came looking for.
					</p>
					<div className="flex flex-wrap gap-2">
						<span className="dict-mini-chip">plain-English senses</span>
						<span className="dict-mini-chip dict-mini-chip--sun">
							word stories
						</span>
						<span className="dict-mini-chip dict-mini-chip--peach">
							branches &amp; roots · real voices
						</span>
					</div>
					<p className="text-[15px] leading-relaxed text-muted-foreground">
						Try it with <b className="text-foreground">resilient</b>: guess from
						the scene, and the meaning will feel earned.
					</p>
					<button
						type="button"
						onClick={() => lookup("resilient")}
						className="self-start text-sm font-extrabold text-[var(--primary)] underline-offset-4 hover:underline"
					>
						See a full entry: resilient ↓
					</button>
					<div className="mt-auto flex items-center gap-3 border-t border-dashed border-[var(--border)] pt-4">
						<span className="flex shrink-0 gap-1.5" aria-hidden>
							{GARDEN_DOTS.map((dot) => (
								<span
									key={dot.id}
									className="size-2 rounded-full"
									style={{ background: dot.background }}
								/>
							))}
						</span>
						<span className="text-[12.5px] leading-snug text-muted-foreground">
							{gardenCount > 0 ? (
								<>
									<b className="text-foreground">{gardenCount}</b>{" "}
									{gardenCount === 1 ? "word" : "words"} in your garden —
									planted words return in practice, just in time.
								</>
							) : (
								"Plant a word and it will come back in practice, just in time."
							)}
						</span>
					</div>
				</aside>
			</section>

			{view === "ready" && model ? (
				<section
					className="dict-card mt-6 overflow-hidden !p-0"
					aria-label="Word encounter"
				>
					<div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
						<p className="text-[13px] font-semibold text-muted-foreground">
							{isExampleOnly ? "Example encounter · " : "You’re exploring · "}
							<b className="text-foreground">{model.headword}</b> ·{" "}
							{model.levelLabel}
						</p>
						<div className="flex flex-wrap gap-2">
							<Button
								type="button"
								variant="outline"
								onClick={() => randomWord(model.headword)}
							>
								<RefreshCw aria-hidden /> Another word
							</Button>
							<Button
								type="button"
								onClick={togglePlant}
								variant={planted ? "accent" : "default"}
								aria-pressed={planted}
							>
								<Sprout aria-hidden /> {planted ? "Planted" : "Plant this word"}
							</Button>
						</div>
					</div>

					<div className="px-5 pb-2 pt-7 text-center sm:px-6">
						<p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
							{model.eyebrow}
						</p>
						<h2 className="mt-2 font-display text-5xl font-semibold tracking-tight sm:text-7xl">
							{model.titleParts.map((part, i) => (
								<span
									key={part.id}
									className={cn(
										part.accent && "italic text-[var(--warning)]",
										part.stress &&
											"bg-[linear-gradient(transparent_60%,var(--accent)_60%)]",
									)}
								>
									{part.text}
									{i < model.titleParts.length - 1 ? " " : ""}
								</span>
							))}
						</h2>
						<p className="mt-2 text-base text-muted-foreground">
							{model.phonetic ? `${model.phonetic} · ` : ""}
							{model.gloss}
						</p>
						<div className="mt-4 flex flex-wrap items-center justify-center gap-2">
							<ListenPill
								label="Listen"
								text={model.headword}
								onSpeak={speakText}
							/>
							<ListenPill
								label="Slower"
								text={model.headword}
								slow
								onSpeak={speakText}
							/>
							{model.syllables.map((syllable) => (
								<button
									key={`${syllable.form}-${syllable.ipa ?? ""}`}
									type="button"
									onClick={() => speakText(syllable.form, true)}
									className="rounded-full border border-dashed border-[var(--warning)] px-3.5 py-2 text-sm font-bold transition hover:bg-[var(--muted)]"
								>
									{syllable.form}
									{syllable.ipa ? (
										<small className="ml-1.5 font-semibold text-muted-foreground">
											{syllable.ipa}
										</small>
									) : null}
								</button>
							))}
							{model.local ? <CefrBadge level={model.local.cefr} /> : null}
						</div>
					</div>

					<div
						className="dict-journey"
						role="tablist"
						aria-label="Word encounter steps"
					>
						{JOURNEY_TABS.map((journeyTab, i) => (
							<button
								key={journeyTab.id}
								type="button"
								role="tab"
								id={`dict-tab-${journeyTab.id}`}
								aria-selected={tab === journeyTab.id}
								aria-controls={`dict-panel-${journeyTab.id}`}
								onClick={() => setTab(journeyTab.id)}
							>
								<span className="dict-journey-dot" aria-hidden />
								{i + 1} · {journeyTab.label}
								<small>{journeyTab.hint}</small>
							</button>
						))}
					</div>

					<div className="p-4 sm:p-6">
						{tab === "plant" ? (
							<div
								key={`${model.key}-plant`}
								role="tabpanel"
								id="dict-panel-plant"
								aria-labelledby="dict-tab-plant"
								className="dict-panel-in"
							>
								<PlantPanel
									model={model}
									lang={lang}
									onLangChange={setLang}
									translationText={translationText}
									onSpeak={speakText}
									onGuess={() => markMission("guess")}
								/>
							</div>
						) : null}
						{tab === "grow" ? (
							<div
								key={`${model.key}-grow`}
								role="tabpanel"
								id="dict-panel-grow"
								aria-labelledby="dict-tab-grow"
								className="dict-panel-in"
							>
								<GrowPanel
									model={model}
									words={words}
									onLookup={lookup}
									onSpeak={speakText}
									onBranches={() => markMission("branches")}
								/>
							</div>
						) : null}
						{tab === "reap" ? (
							<div
								key={`${model.key}-reap`}
								role="tabpanel"
								id="dict-panel-reap"
								aria-labelledby="dict-tab-reap"
								className="dict-panel-in"
							>
								<ReapPanel
									model={model}
									missionDone={missionDone}
									onSpeak={speakText}
									onSentence={() => markMission("sentence")}
								/>
							</div>
						) : null}
					</div>
				</section>
			) : view === "loading" ? (
				<StatusPanel
					title={`Looking up “${term}”…`}
					text="Checking that_word (tword.craole.cc) for a live entry."
				/>
			) : view === "error" ? (
				<StatusPanel title="Could not load that entry" text={liveError}>
					<Button type="button" onClick={retryLive}>
						Try again
					</Button>
				</StatusPanel>
			) : (
				<StatusPanel
					title={`No entry for “${term}” yet`}
					text="It is not in Lexgrove or that_word yet. Try another word, look in the vocabulary library, or hear real speakers on YouGlish."
				>
					<Button type="button" onClick={() => randomWord(term)}>
						<RefreshCw aria-hidden /> Surprise me
					</Button>
					<a
						href={youglishUrl(term)}
						target="_blank"
						rel="noreferrer noopener"
						className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold transition hover:bg-muted"
					>
						<Clapperboard aria-hidden className="size-4" /> Hear it on YouGlish
					</a>
				</StatusPanel>
			)}

			<section className="mt-12">
				<h2 className="font-display text-3xl font-semibold tracking-tight">
					Keep wandering
				</h2>
				<p className="mt-1 text-muted-foreground">
					Curiosity is a curriculum. Follow a particle, a feeling, or a scene —
					every path is a good one.
				</p>
				<div className="mt-5 grid gap-4 md:grid-cols-3">
					<button
						type="button"
						onClick={() => lookup("look after")}
						className="dict-card text-left transition hover:-translate-y-0.5 hover:border-[var(--primary)]"
					>
						<span className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-[var(--warning)]">
							By particle
						</span>
						<h3 className="mt-1 font-display text-xl font-semibold">
							Words that end in “after”
						</h3>
						<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
							look after, take after, run after, go after — one small ending,
							one family of meanings about following and caring.
						</p>
						<span className="mt-3 block text-sm font-bold text-[var(--primary)]">
							Start with look after →
						</span>
					</button>
					<button
						type="button"
						onClick={() => lookup("resilient")}
						className="dict-card text-left transition hover:-translate-y-0.5 hover:border-[var(--primary)]"
					>
						<span className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-[var(--warning)]">
							By feeling
						</span>
						<h3 className="mt-1 font-display text-xl font-semibold">
							Words for bouncing back
						</h3>
						<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
							resilient, adaptable, hopeful, tough — feelings with names, for
							hard weeks and new beginnings.
						</p>
						<span className="mt-3 block text-sm font-bold text-[var(--primary)]">
							Start with resilient →
						</span>
					</button>
					<button
						type="button"
						onClick={() => lookup("serendipity")}
						className="dict-card text-left transition hover:-translate-y-0.5 hover:border-[var(--primary)]"
					>
						<span className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-[var(--warning)]">
							By scene
						</span>
						<h3 className="mt-1 font-display text-xl font-semibold">
							Happy accidents &amp; discoveries
						</h3>
						<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
							serendipity, chance, a lucky find — names for the good surprises
							that make a language feel alive.
						</p>
						<span className="mt-3 block text-sm font-bold text-[var(--primary)]">
							Start with serendipity →
						</span>
					</button>
				</div>
			</section>

			<section className="mt-12">
				<h2 className="font-display text-3xl font-semibold tracking-tight">
					Why it works
				</h2>
				<p className="mt-1 text-muted-foreground">
					Not another word list. A small, kind engine for remembering.
				</p>
				<div className="mt-5 grid gap-4 md:grid-cols-3">
					<div className="dict-card !bg-[var(--accent)] !text-[#25322f]">
						<h3 className="font-display text-xl font-semibold">
							Context before translation
						</h3>
						<p className="mt-1 text-sm leading-relaxed opacity-80">
							A scene, a guess, a picture — then the meaning. Translation stays
							available, but it stops being the first step, so English starts to
							think in English.
						</p>
					</div>
					<div className="dict-card !bg-[#c4e2d2] !text-[#25322f]">
						<h3 className="font-display text-xl font-semibold">
							Connections stick
						</h3>
						<p className="mt-1 text-sm leading-relaxed opacity-80">
							Near-synonyms, opposites, companions and word families turn one
							lookup into a small growing plant. Learners remember the branches,
							not the isolated word.
						</p>
					</div>
					<div className="dict-card !bg-[#f3c7a6] !text-[#25322f]">
						<h3 className="font-display text-xl font-semibold">
							Your sentence, your memory
						</h3>
						<p className="mt-1 text-sm leading-relaxed opacity-80">
							Hear it from real speakers, then say it about your own life.
							Personal sentences are the strongest memory hooks we know — and
							the most fun.
						</p>
					</div>
				</div>
				<p className="mt-6 text-[13px] leading-relaxed text-muted-foreground">
					{langMeta ? `Translation language: ${langMeta.label}. ` : ""}
					Lexgrove-authored entries appear first; live entries come from
					that_word for wider coverage.
				</p>
			</section>
		</main>
	);
}
