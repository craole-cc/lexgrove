import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
	type LiveEntry,
	type LivePhonetic,
	type LiveSense,
	normalizeQuery,
} from "@/next/lib/dictionary";

/**
 * Local Open English WordNet corpus (database/oewn.sqlite, built by
 * `next.oewn` — see src/next/generated/database/import-oewn.mjs).
 *
 * Open English WordNet is CC BY 4.0; this attribution travels with every
 * locally-sourced response.
 */
export const OEWN_SOURCE =
	"Open English WordNet 2025 (CC BY 4.0) — local corpus (database/oewn.sqlite)";

export interface OewnRow {
	headword: string;
	pos: string;
	definition: string;
	examples: string;
	synonyms: string;
	antonyms: string;
	phonetics: string;
}

function parseJsonArray(value: string): unknown[] {
	try {
		const parsed: unknown = JSON.parse(value);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

function parseStrings(value: string): string[] {
	return parseJsonArray(value).filter(
		(x): x is string => typeof x === "string" && x.length > 0,
	);
}

function parsePhonetics(value: string): LivePhonetic[] {
	const out: LivePhonetic[] = [];
	for (const item of parseJsonArray(value)) {
		if (!item || typeof item !== "object") continue;
		const p = item as Record<string, unknown>;
		const phonetic: LivePhonetic = {
			text: typeof p.text === "string" ? p.text : undefined,
			region: typeof p.region === "string" ? p.region : undefined,
		};
		if (
			(phonetic.text || phonetic.region) &&
			!out.some((x) => x.text === phonetic.text && x.region === phonetic.region)
		) {
			out.push(phonetic);
		}
	}
	return out;
}

/**
 * Aggregate flat OEWN sense rows (rank order) into one shared LiveEntry:
 * senses grouped by part of speech, synonyms/antonyms unioned per group.
 */
export function rowsToEntry(rows: OewnRow[]): LiveEntry | null {
	if (rows.length === 0) return null;
	const headword = rows[0].headword;
	const phonetics: LivePhonetic[] = [];
	const groups = new Map<
		string,
		{
			definitions: LiveSense["definitions"];
			synonyms: Set<string>;
			antonyms: Set<string>;
		}
	>();
	for (const row of rows) {
		for (const phonetic of parsePhonetics(row.phonetics)) {
			if (
				!phonetics.some(
					(x) => x.text === phonetic.text && x.region === phonetic.region,
				)
			) {
				phonetics.push(phonetic);
			}
		}
		let group = groups.get(row.pos);
		if (!group) {
			group = { definitions: [], synonyms: new Set(), antonyms: new Set() };
			groups.set(row.pos, group);
		}
		group.definitions.push({
			text: row.definition,
			examples: parseStrings(row.examples),
			synonyms: [],
		});
		for (const term of parseStrings(row.synonyms)) group.synonyms.add(term);
		for (const term of parseStrings(row.antonyms)) group.antonyms.add(term);
	}
	const senses: LiveSense[] = [...groups.entries()].map(([pos, group]) => ({
		partOfSpeech: pos,
		synonyms: [...group.synonyms],
		antonyms: [...group.antonyms],
		definitions: group.definitions,
	}));
	return { headword, phonetics, senses, etymology: [] };
}

/**
 * Env override, else the conventional repo-root location (dev and
 * standalone layouts). The variable name is derived from
 * `application.env_prefix` in `config.toml`: `next.config.ts` injects
 * `APP_ENV_PREFIX` at build time, mirroring the Rust configuration
 * crate's `ENV_PREFIX`. The pre-derivation `LEXGROVE_OEWN_PATH` name
 * is still honoured as a legacy fallback.
 */
export function resolveOewnDbPath(
	env: Record<string, string | undefined> = process.env,
): string | undefined {
	const prefix = process.env.APP_ENV_PREFIX ?? env.APP_ENV_PREFIX ?? "LEX";
	const override = env[`${prefix}_OEWN_PATH`] ?? env.LEXGROVE_OEWN_PATH;
	if (override) return override;
	const candidates = [
		path.join(process.cwd(), "database", "oewn.sqlite"),
		path.join(process.cwd(), "..", "database", "oewn.sqlite"),
		path.join(process.cwd(), "..", "..", "database", "oewn.sqlite"),
	];
	return candidates.find((candidate) => existsSync(candidate));
}

let cached: { dbPath: string; db: DatabaseSync } | null = null;

function openDatabase(dbPath: string): DatabaseSync {
	if (cached && cached.dbPath === dbPath) return cached.db;
	try {
		cached?.db.close();
	} catch {
		// Already closed; replace it below.
	}
	const db = new DatabaseSync(dbPath, { readOnly: true });
	cached = { dbPath, db };
	return db;
}

/**
 * Look up `query` in the local OEWN corpus. Returns null when the corpus
 * is absent/unreadable or has no exact lemma — callers fall back to the
 * live that_word proxy.
 */
export function lookupOewn(
	query: string,
	dbPath: string | undefined = resolveOewnDbPath(),
): LiveEntry[] | null {
	if (!dbPath) return null;
	try {
		const db = openDatabase(dbPath);
		const stmt = db.prepare(
			"SELECT headword, pos, definition, examples, synonyms, antonyms, phonetics FROM entries WHERE word = ? ORDER BY rank",
		);
		const rows = stmt.all(normalizeQuery(query)) as unknown as OewnRow[];
		const entry = rowsToEntry(rows);
		return entry ? [entry] : null;
	} catch {
		return null;
	}
}
