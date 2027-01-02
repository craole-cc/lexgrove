# Next.js Database Setup

SQLite is the canonical local store today. The retained Postgres/Supabase schema is `data/internal/schema.sql` (deferred
hosted option; the SQLite app schema and runtime store follow separately — not in this change). `data/internal/` also
holds `migrations/`, `seeds/` and `queries/` (contract placeholders) plus built SQLite artifacts such as the Open
English WordNet corpus; `data/external/` holds only raw, unmodified upstream datasets (gitignored). The Next.js
catalogue seed is generated at `code/typescript/next/generated/database/generated-seed.sql` from `content/`
(freshness-checked by `pnpm --dir code/typescript/next content:check`), and `apply-seed.mjs` applies it. There is no
seeding logic in TypeScript.

## Files

- **`data/internal/schema.sql`** (deferred Supabase/Postgres option) — tables, indexes, triggers, RLS policies, and the
  `achievements` seed rows. Table names mirror the local-first store shape (`profiles`, `user_word_state`,
  `review_logs`, …) so hosted mode is a data migration, not a rewrite. The content tables keep their historical names
  (`decks`, `deck_words`) — they are the external contract the seed writes to.
- **`code/typescript/next/generated/database/generated-seed.sql`** (generated — do not edit) — words, examples,
  translations, collections, and membership as idempotent SQL: upserts by slug, per-word example replace, translation
  upsert, per-collection membership replace, all in one transaction.
- **`code/typescript/next/generated/database/apply-seed.mjs`** — the whole "logic": open one Postgres connection
  (`DATABASE_URL`) and execute `generated-seed.sql`.
- **`code/typescript/next/generated/database/import-oewn.mjs`** — caches the official Open English WordNet JSON release
  (en-word.net) unmodified in `data/external/` and builds `data/internal/oewn.sqlite`, the local dictionary corpus
  described below.

## Open English WordNet corpus

Words outside the curated collection are defined from a local copy of the Open English WordNet 2025 (CC BY 4.0), built
into `data/internal/oewn.sqlite` (gitignored) by `typescript.next.oewn` from the raw dump cached in `data/external/`:

```bash
typescript.next.oewn   # caches english-wordnet-2025-json.zip in data/external/ and rebuilds the corpus
```

The dictionary route (`code/typescript/next/app/api/dictionary`) reads the corpus server-side with `node:sqlite`
(`LEX_OEWN_PATH` overrides the location; the name derives from `application.env_prefix` in the master config) and
normalises senses into the same shape as the live fallback. Curated Lexgrove entries remain the primary source in the
UI; OEWN is consulted only for words the curated collection does not have, and the that_word live proxy remains the
fallback when the corpus is absent or has no exact lemma. Re-running `typescript.next.oewn` replaces the corpus
atomically; the `meta` table records the edition, source URL and import time.

To avoid rebuilding the corpus for every clone, keep one shared copy in a sibling `temp/` directory
(`../temp/oewn.sqlite` from the repository root) and either symlink it to `data/internal/oewn.sqlite` or point
`LEX_OEWN_PATH` at it. Refresh the shared copy with
`node code/typescript/next/generated/database/import-oewn.mjs --out=../temp/oewn.sqlite`; without `--out` the importer
writes `data/internal/oewn.sqlite` (from `paths.data.internal` in `configuration/paths/data/internal.toml`). Throwaway
clones belong in the same `temp/` directory and should be removed when finished (see [Agent Guidance](../../AGENTS.md)).

## Supabase CLI

The development shell provides the Supabase CLI through `toolchain.supabase` in `configuration/toolchain/supabase.toml`.
`supabase.version` shows its version; `supabase.status` and `supabase.migrations` inspect a configured Supabase project.
The optional `toolchain.supabase.environment` table is for non-private environment defaults. Keep project credentials
and private connection details in `.env`.

The repository does not yet contain a Supabase CLI project or migration history. The schema remains in
`data/internal/schema.sql` until a migration workflow is set up; SQLite (canonical today) needs no hosted project.

## Applying the schema

Any one of:

```bash
# Supabase SQL editor: paste data/internal/schema.sql and run it.
# Supabase CLI: copy schema.sql into supabase/migrations/<timestamp>_init.sql, then:
supabase db push
# Plain Postgres:
psql "$DATABASE_URL" -f data/internal/schema.sql
```

## Assumptions

- The DDL references `auth.users` and `auth.uid()` (RLS policies, profile auto-creation trigger). Supabase provides
  these; a plain Postgres target needs a compatibility `auth` schema, or those policies/triggers dropped.
- `pgcrypto` and `pg_trgm` extensions (created if missing).

## Seeding

```bash
# .env.local (never commit) — a direct Postgres connection string:
DATABASE_URL=postgresql://user:password@host:5432/dbname
# Supabase: Settings -> Database -> Connection string (use the Session
# pooler or direct connection; the runner enables SSL automatically
# for *.supabase.co hosts).

pnpm --dir code/typescript/next db:seed        # applies code/typescript/next/generated/database/generated-seed.sql; re-running is safe
```

Without `DATABASE_URL`, `pnpm --dir code/typescript/next db:seed` prints these instructions and exits 0 (demo mode — the
app serves the same catalogue from the bundle). Content sanity thresholds (≥200 phrasal / ≥300 vocab / ≥50 idioms, every
entry has examples) are asserted by the content generator, so `pnpm --dir code/typescript/next content:generate` fails
loudly before a bad seed can be emitted.

## What stays in the app

`code/typescript/next/lib/supabase.ts` is the Next.js-side adapter (browser anon client for magic-link auth,
server/service-role client for the contact route). It is implementation code, not part of this layer; a future non-Next
implementation would write its own adapter against this schema. Seeding needs none of it — direct SQL over the wire.
