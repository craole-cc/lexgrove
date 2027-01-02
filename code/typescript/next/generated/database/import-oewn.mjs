#!/usr/bin/env node
/**
 * Builds the local Open English WordNet corpus at data/internal/oewn.sqlite —
 * the primary dictionary source for words outside Lexgrove's curated
 * collection (see code/typescript/next/app/api/dictionary/route.ts).
 *
 * Source: the official JSON release from en-word.net (default edition
 * 2025; pass --edition=2025-plus for the edition including proper names).
 * Data is Open English WordNet, CC BY 4.0 — attribution is stored in the
 * corpus `meta` table and surfaced by the dictionary route. The zip is
 * read with a small central-directory reader below (no dependencies);
 * the SQLite write uses Node's built-in node:sqlite, imported lazily so
 * the pure transforms can be unit-tested without it.
 *
 * Usage: node code/typescript/next/generated/database/import-oewn.mjs [--edition=2025|2025-plus] [--from=<zip path>] [--out=<path>]
 *
 * Raw upstream dumps are cached unmodified in data/external/ (gitignored)
 * and reused on re-runs; built SQLite corpora belong in data/internal/.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateRawSync } from "node:zlib";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..", "..", "..", "..", "..");

export const OEWN_EDITIONS = {
	"2025": "english-wordnet-2025-json.zip",
	"2025-plus": "english-wordnet-2025-plus-json.zip",
};

const POS_LABELS = {
	n: "noun",
	v: "verb",
	a: "adjective",
	s: "adjective",
	r: "adverb",
};

function stringArray(v) {
	return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
}

function displayWord(lemma) {
	return lemma.replace(/_/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeWord(lemma) {
	return displayWord(lemma).toLowerCase();
}

/** Read a zip archive (store/deflate entries) into a Map of name -> Buffer. */
export function readZipEntries(buffer) {
	let eocd = -1;
	for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 22 - 65536); i--) {
		if (buffer.readUInt32LE(i) === 0x06054b50) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new Error("not a zip file (no end-of-central-directory record found)");
	const count = buffer.readUInt16LE(eocd + 10);
	if (count === 0xffff) throw new Error("zip64 archives are not supported by this importer");
	let offset = buffer.readUInt32LE(eocd + 16);
	const files = new Map();
	for (let n = 0; n < count; n++) {
		if (buffer.readUInt32LE(offset) !== 0x02014b50) {
			throw new Error("corrupt zip central directory");
		}
		const method = buffer.readUInt16LE(offset + 10);
		const compressedSize = buffer.readUInt32LE(offset + 20);
		const nameLen = buffer.readUInt16LE(offset + 28);
		const extraLen = buffer.readUInt16LE(offset + 30);
		const commentLen = buffer.readUInt16LE(offset + 32);
		const localOffset = buffer.readUInt32LE(offset + 42);
		const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLen);
		const localNameLen = buffer.readUInt16LE(localOffset + 26);
		const localExtraLen = buffer.readUInt16LE(localOffset + 28);
		const dataStart = localOffset + 30 + localNameLen + localExtraLen;
		const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
		if (method === 8) files.set(name, inflateRawSync(compressed));
		else if (method === 0) files.set(name, Buffer.from(compressed));
		else throw new Error(`unsupported zip entry compression method ${method} (${name})`);
		offset += 46 + nameLen + extraLen + commentLen;
	}
	return files;
}

/**
 * Flatten parsed OEWN JSON files (entries-*.json plus per-lexfile synset
 * files) into lookup rows: one row per word sense, ordered by `rank`
 * within each word (OEWN sense order, most common first).
 */
export function rowsFromOewnFiles(files) {
	const synsets = new Map();
	const entryFiles = [];
	for (const [name, json] of files) {
		if (name.startsWith("entries-")) entryFiles.push([name, json]);
		else if (name !== "frames.json" && json && typeof json === "object") {
			for (const [id, synset] of Object.entries(json)) synsets.set(id, synset);
		}
	}
	entryFiles.sort(([a], [b]) => a.localeCompare(b));

	const rows = [];
	const rankByWord = new Map();
	for (const [, entries] of entryFiles) {
		for (const [lemma, posBlocks] of Object.entries(entries ?? {})) {
			const word = normalizeWord(lemma);
			if (!word || !posBlocks || typeof posBlocks !== "object") continue;
			const headword = displayWord(lemma);
			for (const [posCode, block] of Object.entries(posBlocks)) {
				const phonetics = [];
				for (const p of block?.pronunciation ?? []) {
					if (typeof p?.value !== "string" || !p.value) continue;
					const text = p.value.startsWith("/") ? p.value : `/${p.value}/`;
					const item = p.variety ? { text, region: p.variety } : { text };
					if (!phonetics.some((x) => x.text === item.text && x.region === item.region)) {
						phonetics.push(item);
					}
				}
				for (const sense of block?.sense ?? []) {
					const synset = synsets.get(sense?.synset);
					if (!synset) continue;
					const definition = stringArray(synset.definition).join(" ").trim();
					const pos = POS_LABELS[synset.partOfSpeech] ?? POS_LABELS[posCode];
					if (!definition || !pos) continue;
					const examples = [
						...new Set([...stringArray(synset.example), ...stringArray(sense.sent)]),
					];
					const synonyms = [
						...new Set(
							stringArray(synset.members)
								.map(displayWord)
								.filter((m) => normalizeWord(m) !== word),
						),
					];
					const antonyms = [
						...new Set(
							stringArray(sense.antonym)
								.map((ref) => displayWord(ref.split("%")[0]))
								.filter((m) => normalizeWord(m) !== word),
						),
					];
					const rank = rankByWord.get(word) ?? 0;
					rankByWord.set(word, rank + 1);
					rows.push({
						word,
						headword,
						pos,
						synset: sense.synset,
						definition,
						examples,
						synonyms,
						antonyms,
						phonetics,
						rank,
					});
				}
			}
		}
	}
	return { rows, synsetCount: synsets.size, wordCount: rankByWord.size };
}

/** Write the flattened rows to a fresh SQLite corpus at `outPath` (atomic replace). */
export async function buildDatabase({ files, outPath, meta }) {
	const { rows, synsetCount, wordCount } = rowsFromOewnFiles(files);
	const { DatabaseSync } = await import("node:sqlite");
	const tmpPath = `${outPath}.tmp-${process.pid}`;
	rmSync(tmpPath, { force: true });
	const db = new DatabaseSync(tmpPath);
	try {
		db.exec(
			`CREATE TABLE entries (
				word TEXT NOT NULL,
				headword TEXT NOT NULL,
				pos TEXT NOT NULL,
				synset TEXT NOT NULL,
				definition TEXT NOT NULL,
				examples TEXT NOT NULL,
				synonyms TEXT NOT NULL,
				antonyms TEXT NOT NULL,
				phonetics TEXT NOT NULL,
				rank INTEGER NOT NULL
			);
			CREATE INDEX entries_word_rank_idx ON entries(word, rank);
			CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
			BEGIN;`,
		);
		const insert = db.prepare(
			"INSERT INTO entries (word, headword, pos, synset, definition, examples, synonyms, antonyms, phonetics, rank) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
		);
		for (const r of rows) {
			insert.run(
				r.word,
				r.headword,
				r.pos,
				r.synset,
				r.definition,
				JSON.stringify(r.examples),
				JSON.stringify(r.synonyms),
				JSON.stringify(r.antonyms),
				JSON.stringify(r.phonetics),
				r.rank,
			);
		}
		const insertMeta = db.prepare("INSERT INTO meta (key, value) VALUES (?, ?)");
		for (const [key, value] of Object.entries({
			...meta,
			synsets: String(synsetCount),
			words: String(wordCount),
			senses: String(rows.length),
		})) {
			insertMeta.run(key, String(value));
		}
		db.exec("COMMIT;");
	} catch (error) {
		try {
			db.exec("ROLLBACK;");
		} catch {
			// Nothing to roll back; the temp file is removed below.
		}
		db.close();
		rmSync(tmpPath, { force: true });
		throw error;
	}
	db.close();
	renameSync(tmpPath, outPath);
	return { rows: rows.length, words: wordCount, synsets: synsetCount };
}

async function defaultOutPath() {
	try {
		const { loadProjectConfig } = await import("../../scripts/resolve-config.mjs");
		const config = loadProjectConfig(repoRoot).config;
		const data = config?.paths?.data;
		const db = data?.internal;
		if (data?.root && db?.root && db?.oewn) {
			return path.join(repoRoot, data.root, db.root, db.oewn);
		}
	} catch {
		// Fall through to the conventional location.
	}
	return path.join(repoRoot, "data", "internal", "oewn.sqlite");
}

async function main() {
	const args = Object.fromEntries(
		process.argv.slice(2).map((a) => {
			const [k, v] = a.replace(/^--/, "").split("=");
			return [k, v ?? true];
		}),
	);
	const edition = typeof args.edition === "string" ? args.edition : "2025";
	const fileName = OEWN_EDITIONS[edition];
	if (!fileName) {
		throw new Error(`unknown edition "${edition}" (expected one of: ${Object.keys(OEWN_EDITIONS).join(", ")})`);
	}
	const sourceUrl = `https://en-word.net/downloads/${fileName}`;
	let buffer;
	if (typeof args.from === "string") {
		buffer = readFileSync(path.resolve(repoRoot, args.from));
	} else {
		// Raw upstream dumps live unmodified in data/external/ (gitignored)
		// and are reused on re-runs; only built artifacts go elsewhere.
		const rawDir = path.join(repoRoot, "data", "external");
		const rawPath = path.join(rawDir, fileName);
		if (existsSync(rawPath)) {
			console.log(`Using cached raw dump ${path.relative(repoRoot, rawPath)} ...`);
			buffer = readFileSync(rawPath);
		} else {
			console.log(`Downloading ${sourceUrl} ...`);
			const res = await fetch(sourceUrl, {
				headers: { "User-Agent": "Lexgrove-OEWN-Import/1.0 (+https://github.com/craole-cc/lexgrove)" },
			});
			if (!res.ok) throw new Error(`download failed (${res.status} ${res.statusText})`);
			buffer = Buffer.from(await res.arrayBuffer());
			mkdirSync(rawDir, { recursive: true });
			writeFileSync(rawPath, buffer);
		}
	}
	const raw = readZipEntries(buffer);
	const files = new Map();
	for (const [name, content] of raw) {
		if (name.startsWith("entries-") || (name.endsWith(".json") && name !== "frames.json")) {
			files.set(name, JSON.parse(content.toString("utf8")));
		}
	}
	const outPath =
		typeof args.out === "string" ? path.resolve(repoRoot, args.out) : await defaultOutPath();
	const displayEdition = edition === "2025-plus" ? "2025+" : edition;
	const result = await buildDatabase({
		files,
		outPath,
		meta: {
			edition,
			source_url: typeof args.from === "string" ? `file:${args.from}` : sourceUrl,
			attribution: `Open English WordNet ${displayEdition} (CC BY 4.0)`,
			licence: "CC BY 4.0",
			imported_at: new Date().toISOString(),
		},
	});
	const megabytes = (statSync(outPath).size / (1024 * 1024)).toFixed(1);
	console.log(
		`Open English WordNet ${displayEdition}: ${result.words.toLocaleString()} words, ${result.rows.toLocaleString()} senses (${result.synsets.toLocaleString()} synsets) -> ${path.relative(repoRoot, outPath)} (${megabytes} MB)`,
	);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main();
}
