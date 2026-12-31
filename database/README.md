# Database layer

The canonical Postgres schema and the content seeder live here, outside
any framework. `schema.sql` is plain Postgres DDL; `seed.ts` loads the
generated catalogue (`src/content/generated`) into it.

## Files

- **`schema.sql`** — tables, indexes, triggers, RLS policies, and the
  `achievements` seed rows. Table names mirror the local-first store
  shape (`profiles`, `user_word_state`, `review_logs`, …) so hosted mode
  is a data migration, not a rewrite. The content tables keep their
  historical names (`decks`, `deck_words`) — they are the external
  contract the seeder writes to.
- **`seed.ts`** — idempotent upserts of words, examples, translations,
  and collections (`pnpm db:seed`). Without credentials it validates
  the bundled content and exits 0 (demo mode).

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
# .env.local (never commit):
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>

pnpm db:seed
```

The seeder currently talks to Postgres over the Supabase REST API
(supabase-js). That transport is the one documented swap point — any
Postgres client that can upsert the same rows works without touching
the schema or the app.

## What stays in the app

`src/lib/supabase.ts` is the Next.js-side adapter (browser anon client
for magic-link auth, server/service-role client for the contact
route). It is implementation code, not part of this layer; a future
non-Next implementation would write its own adapter against this
schema.
