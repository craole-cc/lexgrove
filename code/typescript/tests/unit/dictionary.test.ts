import { describe, expect, it } from "vitest";
import type { WordEntry } from "@/typescript/generated/content/types";
import {
	blankHeadwordExample,
	findLocalEntry,
	highlightHeadword,
	liveAntonyms,
	liveSynonyms,
	normalizeLiveEntry,
	normalizeQuery,
	relatedGroups,
} from "@/typescript/lib/dictionary";

function makeWord(
	partial: Partial<WordEntry> & { id: string; headword: string },
): WordEntry {
	return {
		type: "phrasal",
		pos: "phrasal verb",
		definition: "test definition",
		cefr: "A2",
		topic: "family",
		isPhrasal: true,
		examples: ["An example sentence."],
		collocations: [],
		usageNote: "A usage note.",
		synonyms: [],
		published: true,
		translations: {},
		...partial,
	};
}

const WORDS: WordEntry[] = [
	makeWord({ id: "look-after", headword: "look after" }),
	makeWord({ id: "look-up", headword: "look up", topic: "information" }),
	makeWord({ id: "look-into", headword: "look into", topic: "information" }),
	makeWord({ id: "take-after", headword: "take after" }),
	makeWord({
		id: "child",
		headword: "child",
		type: "vocab",
		pos: "noun",
		isPhrasal: false,
		synonyms: ["kid", "youngster"],
	}),
];

describe("normalizeQuery", () => {
	it("lowercases, trims and collapses whitespace", () => {
		expect(normalizeQuery("  Look   AFTER ")).toBe("look after");
	});
});

describe("findLocalEntry", () => {
	it("matches a headword case-insensitively", () => {
		expect(findLocalEntry(WORDS, "LOOK AFTER")?.id).toBe("look-after");
	});

	it("matches the slug form", () => {
		expect(findLocalEntry(WORDS, "look up")?.id).toBe("look-up");
	});

	it("falls back to a prefix match", () => {
		expect(findLocalEntry(WORDS, "look a")?.id).toBe("look-after");
	});

	it("returns undefined for unknown words and empty queries", () => {
		expect(findLocalEntry(WORDS, "zzqqx")).toBeUndefined();
		expect(findLocalEntry(WORDS, "   ")).toBeUndefined();
	});
});

describe("relatedGroups", () => {
	it("includes the curated synonyms group when present", () => {
		const child = WORDS.find((w) => w.id === "child") as WordEntry;
		const groups = relatedGroups(child, WORDS, []);
		expect(groups[0]?.label).toBe("Synonyms");
		expect(groups[0]?.terms).toEqual(["kid", "youngster"]);
	});

	it("groups phrasal family and same-particle neighbours", () => {
		const lookAfter = WORDS[0] as WordEntry;
		const groups = relatedGroups(lookAfter, WORDS, ["look-up", "look-into"]);
		const labels = groups.map((g) => g.label);
		expect(labels).toContain("More with “look”");
		expect(labels).toContain("With “after”");
		const family = groups.find((g) => g.label === "More with “look”");
		expect(family?.terms).toEqual(["look up", "look into"]);
		const particle = groups.find((g) => g.label === "With “after”");
		expect(particle?.terms).toEqual(["take after"]);
	});

	it("never returns the word itself and never duplicates terms", () => {
		const lookAfter = WORDS[0] as WordEntry;
		const groups = relatedGroups(lookAfter, WORDS, ["look-up"]);
		const all = groups.flatMap((g) => g.terms.map((t) => t.toLowerCase()));
		expect(all).not.toContain("look after");
		expect(new Set(all).size).toBe(all.length);
	});
});

describe("highlightHeadword", () => {
	it("highlights the exact headword", () => {
		const segs = highlightHeadword("Can you look after my dog?", "look after");
		expect(segs.filter((s) => s.hit).map((s) => s.text)).toEqual([
			"look after",
		]);
	});

	it("highlights inflected forms of the first word", () => {
		const segs = highlightHeadword(
			"My grandmother looks after the children.",
			"look after",
		);
		expect(segs.filter((s) => s.hit).map((s) => s.text)).toEqual([
			"looks after",
		]);
		expect(segs.find((s) => s.hit)?.start).toBe(15);
	});

	it("highlights a single-word headword", () => {
		const segs = highlightHeadword("Plants need water to grow.", "water");
		expect(segs.filter((s) => s.hit).map((s) => s.text)).toEqual(["water"]);
	});

	it("returns one non-hit segment when nothing matches", () => {
		const segs = highlightHeadword("Nothing to see here.", "look after");
		expect(segs).toEqual([
			{ text: "Nothing to see here.", hit: false, start: 0 },
		]);
	});
});

describe("blankHeadwordExample", () => {
	it("splits an example around an inflected phrasal verb", () => {
		expect(
			blankHeadwordExample(
				"My grandmother looks after the children.",
				"look after",
			),
		).toEqual({
			before: "My grandmother ",
			answer: "looks after",
			after: " the children.",
		});
	});

	it("splits an example around a single word", () => {
		expect(
			blankHeadwordExample("Children can be very resilient.", "resilient"),
		).toEqual({
			before: "Children can be very ",
			answer: "resilient",
			after: ".",
		});
	});

	it("returns null when the example does not contain the headword", () => {
		expect(
			blankHeadwordExample("Nothing to see here.", "look after"),
		).toBeNull();
	});
});

describe("normalizeLiveEntry + live thesaurus helpers", () => {
	const raw = {
		headword: "resilient",
		phonetics: [{ text: "/rɪˈzɪliənt/", audio: "https://example.com/a.ogg" }],
		senses: [
			{
				part_of_speech: "adjective",
				synonyms: ["flexible", "strong"],
				antonyms: ["brittle"],
				definitions: [
					{
						text: "Returning quickly to normal after damaging events.",
						examples: ["a resilient community"],
						attributedExamples: [{ text: "attributed example here" }],
						synonyms: ["adaptable"],
					},
				],
			},
		],
		etymology: [],
	};

	it("normalises a that_word entry", () => {
		const entry = normalizeLiveEntry(raw);
		expect(entry?.headword).toBe("resilient");
		expect(entry?.senses[0]?.partOfSpeech).toBe("adjective");
		expect(entry?.senses[0]?.definitions[0]?.examples).toEqual([
			"a resilient community",
			"attributed example here",
		]);
		expect(entry?.phonetics[0]?.audio).toContain("example.com");
	});

	it("merges and de-duplicates synonyms and antonyms", () => {
		const entry = normalizeLiveEntry(raw) as NonNullable<
			ReturnType<typeof normalizeLiveEntry>
		>;
		expect(liveSynonyms(entry)).toEqual(["flexible", "strong", "adaptable"]);
		expect(liveAntonyms(entry)).toEqual(["brittle"]);
	});

	it("rejects malformed entries", () => {
		expect(normalizeLiveEntry(null)).toBeNull();
		expect(normalizeLiveEntry({ senses: [] })).toBeNull();
		expect(normalizeLiveEntry("resilient")).toBeNull();
	});
});
