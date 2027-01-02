import { describe, expect, it } from "vitest";
import {
	fallbackCorrect,
	fallbackSentence,
} from "@/typescript/lib/content/fallback";
import { hashString, seededShuffle } from "@/typescript/lib/content/answers";
import {
	ALL_WORDS,
	CONTENT_COUNTS,
	COLLECTIONS,
	wordById,
} from "@/typescript/generated/content";
import { estimateLevel, PLACEMENT } from "@/typescript/lib/placement";
import {
	blankOutExample,
	buildSessionWords,
	sessionSizeForMinutes,
} from "@/typescript/lib/session";
import { newWordState } from "@/typescript/lib/srs";

describe("bundled learning content", () => {
	it("meets the minimum catalogue sizes", () => {
		expect(CONTENT_COUNTS.phrasal).toBeGreaterThanOrEqual(200);
		expect(CONTENT_COUNTS.vocab).toBeGreaterThanOrEqual(300);
		expect(CONTENT_COUNTS.idioms).toBeGreaterThanOrEqual(50);
	});

	it("every entry has a definition and at least one clean example", () => {
		for (const w of ALL_WORDS) {
			expect(w.definition.trim().length).toBeGreaterThan(5);
			expect(w.examples.length).toBeGreaterThanOrEqual(1);
			expect(w.examples.join(" ")).not.toContain("PLACEHOLDER");
			expect(w.examples.join(" ")).not.toContain("TODO");
		}
	});

	it("phrasal verbs carry separability, transitivity and register; ids are unique", () => {
		const ids = new Set(ALL_WORDS.map((w) => w.id));
		expect(ids.size).toBe(ALL_WORDS.length);
		for (const w of ALL_WORDS.filter((x) => x.type === "phrasal")) {
			expect(typeof w.separable).toBe("boolean");
			expect(["transitive", "intransitive", "both"]).toContain(w.transitive);
			expect(["informal", "formal", "neutral"]).toContain(w.register);
		}
	});

	it("key phrasal verbs exist with correct separability", () => {
		expect(wordById("get-up")).toBeTruthy();
		expect(wordById("look-after")?.separable).toBe(false);
		expect(wordById("put-off")?.separable).toBe(true);
		expect(wordById("come-up-with")).toBeTruthy();
	});

	it("collections reference real words", () => {
		const ids = new Set(ALL_WORDS.map((w) => w.id));
		for (const d of COLLECTIONS)
			for (const id of d.wordIds) expect(ids.has(id)).toBe(true);
	});
});

describe("session building", () => {
	it("blank-out replaces the phrasal verb (including pronoun-split forms)", () => {
		const putOff = wordById("put-off");
		if (!putOff) throw new Error("put-off not found");
		const blanked = blankOutExample(putOff);
		expect(blanked).toContain("___");
		expect(blanked?.toLowerCase()).not.toContain("put off");
		const lookAfter = wordById("look-after");
		if (!lookAfter) throw new Error("look-after not found");
		expect(blankOutExample(lookAfter)).toContain("___");
	});

	it("due words come before new words, level-near new words first", () => {
		const pool = ALL_WORDS.filter((w) => w.type === "vocab").slice(0, 40);
		const dueWord = pool[5];
		const states = {
			[dueWord.id]: {
				...newWordState(dueWord.id),
				dueAt: new Date(Date.now() - 1000).toISOString(),
				state: "review" as const,
				reps: 3,
			},
		};
		const session = buildSessionWords(pool, states, "A1", 5);
		expect(session[0].id).toBe(dueWord.id);
		expect(session.length).toBe(5);
	});

	it("session sizes scale with daily minutes", () => {
		expect(sessionSizeForMinutes(5)).toBeLessThan(sessionSizeForMinutes(10));
		expect(sessionSizeForMinutes(10)).toBeLessThan(sessionSizeForMinutes(20));
	});

	it("daily challenge selection is deterministic for a date", () => {
		const a = seededShuffle(ALL_WORDS, hashString("2026-12-29"))
			.slice(0, 5)
			.map((w) => w.id);
		const b = seededShuffle(ALL_WORDS, hashString("2026-12-29"))
			.slice(0, 5)
			.map((w) => w.id);
		expect(a).toEqual(b);
	});
});

describe("placement estimator", () => {
	it("all correct estimates C1; none correct estimates A1", () => {
		const all = PLACEMENT.map((q) => q.answer);
		expect(estimateLevel(all).level).toBe("C1");
		expect(estimateLevel(Array(PLACEMENT.length).fill(-1)).level).toBe("A1");
	});
});

describe("AI fallback behaviour", () => {
	it("corrects capitalisation, punctuation and common mistakes kindly", () => {
		const { corrected, feedback } = fallbackCorrect(
			"i dont like alot of coffee",
			"like",
		);
		expect(corrected[0]).toBe("I");
		expect(corrected).toContain("don't");
		expect(corrected).toContain("a lot");
		expect(corrected.endsWith(".")).toBe(true);
		expect(feedback.length).toBeGreaterThan(10);
	});

	it("flags a missing target phrase", () => {
		const { feedback } = fallbackCorrect(
			"I went to the shop today.",
			"put off",
		);
		expect(feedback).toContain("put off");
	});

	it("separable phrasal sentence uses pronoun-in-middle form", () => {
		const putOff = wordById("put-off");
		if (!putOff) throw new Error("put-off not found");
		expect(fallbackSentence(putOff, "A2")).toContain("put it off");
	});
});
