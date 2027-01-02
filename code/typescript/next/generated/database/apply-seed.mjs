#!/usr/bin/env node
/**
 * Applies code/typescript/next/generated/database/generated-seed.sql — generated catalogue data — to Postgres.
 *
 * This runner contains no mapping logic: it opens one connection and
 * executes the SQL file (which wraps itself in a transaction). Set
 * DATABASE_URL in the repo-root .env (Supabase: Settings -> Database
 * -> Connection string). Without it, prints setup steps, exits 0.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..", "..", "..", "..", "..");

// Same root-.env convention as next.config.ts (no shell sourcing):
// load .env.local/.env if present, then expand ${VAR} references in
// just-loaded values (Node's loader does not expand them).
const envBefore = new Set(Object.keys(process.env));
for (const name of [".env.local", ".env"]) {
	try {
		process.loadEnvFile(path.join(repoRoot, name));
	} catch {
		// Optional: absent env is handled below.
	}
}
for (let pass = 0; pass < 2; pass++) {
	for (const key of Object.keys(process.env)) {
		if (envBefore.has(key)) continue;
		const value = process.env[key];
		if (value?.includes("${")) {
			process.env[key] = value.replace(
				/\$\{([^}]+)\}/g,
				(match, k) => process.env[k] ?? match,
			);
		}
	}
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
	console.log(
		[
			"No DATABASE_URL found — seed not applied (demo mode).",
			"The app serves this exact content from the bundle, so it works",
			"with zero configuration. To seed a Postgres database:",
			"",
			"  1. Apply data/internal/schema.sql (Supabase SQL editor, or",
			"     psql $DATABASE_URL -f data/internal/schema.sql).",
			"  2. Set DATABASE_URL in .env.local (Supabase: Settings ->",
			"     Database -> Connection string).",
			"  3. Re-run: pnpm --dir code/typescript/next db:seed",
		].join("\n"),
	);
	process.exit(0);
}

// Supabase hosts require TLS; a plain local Postgres usually doesn't.
const ssl =
	connectionString.includes(".supabase.co") &&
	!connectionString.includes("sslmode=")
		? { rejectUnauthorized: false }
		: undefined;
const client = new pg.Client({ connectionString, ssl });
await client.connect();
try {
	await client.query(readFileSync(path.join(here, "generated-seed.sql"), "utf8"));
	console.log("generated-seed.sql applied.");
} finally {
	await client.end();
}
