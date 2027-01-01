# Database layer

The canonical Postgres schema and the catalogue seed data live here,
outside any framework. `schema.sql` is plain Postgres DDL. `generated-seed.sql`
is generated data — the content generator emits it from
`assets/content` (freshness-checked by `pnpm content:check`), and
`apply-seed.mjs` applies it. There is no seeding logic in TypeScript.

## Files

- **`schema.sql`** — tables, indexes, triggers, RLS policies, and the
  `achievements` seed rows. Table names mirror the local-first store
  shape (`profiles`, `user_word_state`, `review_logs`, …) so hosted mode
  is a data migration, not a rewrite. The content tables keep their
  historical names (`decks`, `deck_words`) — they are the external
  contract the seed writes to.
- **`generated-seed.sql`** (generated — do not edit) — words, examples,
  translations, collections, and membership as idempotent SQL:
  upserts by slug, per-word example replace, translation upsert,
  per-collection membership replace, all in one transaction.
- **`apply-seed.mjs`** — the whole "logic": open one Postgres
  connection (`DATABASE_URL`) and execute `generated-seed.sql`.

## Applying the schema

Any one of:

```bash
# Supabase SQL editor: paste database/schema.sql and run it.
# Supabase CLI: copy schema.sql into supabase/migrations/<timestamp>_init.sql, then:
supabase db push
# Plain Postgres:
psql "$DATABASE_URL" -f database/schema.sql
```

## Assumptions

- The DDL references `auth.users` and `auth.uid()` (RLS policies,
  profile auto-creation trigger). Supabase provides these; a plain
  Postgres target needs a compatibility `auth` schema, or those
  policies/triggers dropped.
- `pgcrypto` and `pg_trgm` extensions (created if missing).

## Seeding

```bash
# .env.local (never commit) — a direct Postgres connection string:
DATABASE_URL=postgresql://user:password@host:5432/dbname
# Supabase: Settings -> Database -> Connection string (use the Session
# pooler or direct connection; the runner enables SSL automatically
# for *.supabase.co hosts).

pnpm db:seed        # applies database/generated-seed.sql; re-running is safe
```

Without `DATABASE_URL`, `pnpm db:seed` prints these instructions and
exits 0 (demo mode — the app serves the same catalogue from the
bundle). Content sanity thresholds (≥200 phrasal / ≥300 vocab /
≥50 idioms, every entry has examples) are asserted by the content
generator, so `pnpm content:generate` fails loudly before a bad
seed can be emitted.

## What stays in the app

`src/next/lib/supabase.ts` is the Next.js-side adapter (browser anon
client for magic-link auth, server/service-role client for the contact
route). It is implementation code, not part of this layer; a future
non-Next implementation would write its own adapter against this
schema. Seeding needs none of it — direct SQL over the wire.
