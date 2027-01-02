import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
	lookupOewn,
	resolveOewnDbPath,
	rowsToEntry,
} from "@/typescript/app/api/dictionary/oewn";
import { buildDatabase } from "@/typescript/generated/database/import-oewn.mjs";

const dir = mkdtempSync(path.join(tmpdir(), "lexgrove-oewn-"));
const dbPath = path.join(dir, "oewn.sqlite");

afterAll(() => {
	rmSync(dir, { recursive: true, force: true });
});

// Fixture shaped like the official english-wordnet-2025-json.zip payloads.
const FILES = new Map([
	[
		"entries-a.json",
		{
			alive: {
				a: {
					pronunciation: [{ value: "əˈlaɪv", variety: "US" }],
					sense: [
						{
							id: "alive%3:00:01::",
							synset: "00095301-a",
							antonym: ["dead%3:00:01::"],
						},
					],
				},
			},
		},
	],
	[
		"entries-r.json",
		{
			resilient: {
				a: {
					sense: [
						{ id: "resilient%5:00:00:spirited:00", synset: "02288300-s" },
						{ id: "resilient%5:00:00:elastic:00", synset: "00847134-s" },
					],
				},
			},
		},
	],
	[
		"adj.all.json",
		{
			"00095301-a": {
				definition: ["possessing life"],
				example: ["the living organism died"],
				members: ["alive"],
				partOfSpeech: "a",
			},
			"02288300-s": {
				definition: [
					"recovering readily from adversity, depression, or the like",
				],
				members: ["resilient"],
				partOfSpeech: "s",
			},
			"00847134-s": {
				definition: ["elastic; rebounds readily"],
				example: ["a lively tennis ball"],
				members: ["bouncy", "live", "lively", "resilient", "springy"],
				partOfSpeech: "s",
			},
		},
	],
]);

describe("rowsToEntry", () => {
	it("groups rows by part of speech in rank order", () => {
		const entry = rowsToEntry([
			{
				headword: "bank",
				pos: "noun",
				definition: "sloping land",
				examples: JSON.stringify(["he sat on the bank"]),
				synonyms: "[]",
				antonyms: "[]",
				phonetics: "[]",
			},
			{
				headword: "bank",
				pos: "verb",
				definition: "put into a bank account",
				examples: "[]",
				synonyms: JSON.stringify(["deposit"]),
				antonyms: "[]",
				phonetics: "[]",
			},
			{
				headword: "bank",
				pos: "noun",
				definition: "a financial institution",
				examples: "[]",
				synonyms: "[]",
				antonyms: "[]",
				phonetics: "[]",
			},
		]);
		expect(entry?.headword).toBe("bank");
		expect(entry?.senses.map((s) => s.partOfSpeech)).toEqual(["noun", "verb"]);
		expect(entry?.senses[0].definitions.map((d) => d.text)).toEqual([
			"sloping land",
			"a financial institution",
		]);
		expect(entry?.senses[1].synonyms).toEqual(["deposit"]);
	});

	it("returns null for no rows", () => {
		expect(rowsToEntry([])).toBeNull();
	});
});

describe("OEWN corpus import and lookup", () => {
	it("builds a corpus from OEWN JSON files", async () => {
		const result = await buildDatabase({
			files: FILES,
			outPath: dbPath,
			meta: { edition: "2025" },
		});
		expect(result).toEqual({ rows: 3, words: 2, synsets: 3 });
	});

	it("looks up senses with synonyms, antonyms and phonetics", () => {
		const alive = lookupOewn("alive", dbPath);
		expect(alive).toHaveLength(1);
		expect(alive?.[0].senses[0].partOfSpeech).toBe("adjective");
		expect(alive?.[0].senses[0].definitions[0].text).toBe("possessing life");
		expect(alive?.[0].senses[0].definitions[0].examples).toContain(
			"the living organism died",
		);
		expect(alive?.[0].senses[0].antonyms).toEqual(["dead"]);
		expect(alive?.[0].phonetics).toEqual([{ text: "/əˈlaɪv/", region: "US" }]);
	});

	it("unions synset members across senses as synonyms, excluding the headword", () => {
		const resilient = lookupOewn("Resilient", dbPath);
		expect(resilient?.[0].senses).toHaveLength(1);
		expect(resilient?.[0].senses[0].synonyms).toContain("bouncy");
		expect(resilient?.[0].senses[0].synonyms).toContain("springy");
		expect(resilient?.[0].senses[0].synonyms).not.toContain("resilient");
		expect(resilient?.[0].senses[0].definitions).toHaveLength(2);
	});

	it("returns null for unknown words and missing databases", () => {
		expect(lookupOewn("zzzznotaword", dbPath)).toBeNull();
		expect(lookupOewn("alive", "/definitely/missing/oewn.sqlite")).toBeNull();
	});
});

describe("resolveOewnDbPath", () => {
	it("derives the override name from the configured env prefix", () => {
		expect(
			resolveOewnDbPath({
				APP_ENV_PREFIX: "PRO",
				PRO_OEWN_PATH: "/tmp/pro.sqlite",
			}),
		).toBe("/tmp/pro.sqlite");
	});

	it("only honours the name derived for the configured prefix", () => {
		const resolved = resolveOewnDbPath({
			APP_ENV_PREFIX: "PRO",
			LEX_OEWN_PATH: "/tmp/wrong-prefix.sqlite",
			OEWN_PATH: "/tmp/bare.sqlite",
		});
		expect(resolved).not.toBe("/tmp/wrong-prefix.sqlite");
		expect(resolved).not.toBe("/tmp/bare.sqlite");
	});
});
