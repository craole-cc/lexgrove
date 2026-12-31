# Lexgrove — Architecture & decisions

## The three most important decisions

### 1. Local-first state with Supabase as the hosted backend (not a blocker)

The brief asks for Supabase (Postgres + Auth + RLS) **and** for
`pnpm install && pnpm dev` to run with no errors for a brand-new user. Those two
goals conflict unless the app degrades gracefully, so Lexgrove is built
local-first:

- All learner state (profile, word states, reviews, sessions, settings) lives in
  a single typed store (`src/next/lib/store.tsx`) persisted to `localStorage`.
- When `NEXT_PUBLIC_SUPABASE_URL` + anon key are present, magic-link and Google
  OAuth run through Supabase Auth; the Postgres schema in
  `database/schema.sql` mirrors the local state shape **exactly**
  (`profiles`, `user_word_state`, `review_logs`, …), so moving a learner to
  hosted mode is a data migration, not a rewrite.
- The seed script (`database/seed.ts`) is the bridge: with service-role
  credentials it upserts the bundled catalogue into Postgres idempotently;
  without them it validates content and exits 0.

This is also what makes offline study trivially correct: a session is generated
from local data, reviews are applied to the local store immediately, and the
service worker caches the app shell. Hosted mode syncs the same shapes to
RLS-protected tables.

### 2. A pure, unit-tested FSRS-inspired scheduler

We implement the core of FSRS as a **pure function** (`src/next/lib/srs.ts`):
stability, difficulty (1–10), retrievability `R = (1 + 19/81 · t/S)^-0.5`,
90%-retention intervals, lapse collapse on “Again”, and super-linear growth on
“Easy”. Why FSRS over SM-2? FSRS models memory with two per-item variables
(stability + difficulty) fitted from recall history, and consistently beats
SM-2 on retention for the same review count in Anki's FSRS benchmarks — learners
study fewer cards for the same memory. We use a documented simplification
(deterministic growth factors instead of the full optimiser fit) because it is
transparent, dependency-free, testable in Vitest, and behaves identically from a
learner's point of view. Rating semantics: Again → 10-minute relearn + lapse;
Hard → difficulty +1, gentler growth; Good → standard growth; Easy → difficulty
−1, accelerated growth. Every practice mode writes through the same
`recordReview` path, so games are never wasted.

### 3. One content source of truth

`src/next/lib/data/*.ts` (compact, reviewable tuple tables) is compiled by
`content.ts` into `WordEntry[]` + decks. The app, the placement/daily-challenge
generators, the sitemap, and `pnpm db:seed` all read the same objects — there is
no second copy to drift. Translations are a per-word record
(`{ es, fr, de, pt, ar, zh, ja, ru }` subset), so adding a language is adding
keys, never a schema change (and in Postgres it's rows in `word_translations`).

## Request / data flow

```
Browser ──► Next.js (App Router, RSC by default)
              ├─ Server Actions / Route Handlers ──► Zod validation ──► rate limit
              │        └─ AI Coach: provider (env) or deterministic fallback
              ├─ Store (Context + localStorage) ──► FSRS scheduling, streaks, toasts
              └─ Supabase (when configured) ──► Auth + Postgres (RLS per user)
Service worker ──► cache-first assets, network-first navigations, /offline fallback
```

## Rendering & performance choices

- Server Components for static/legal/library shells; interactive islands
  (study, games, charts) are client components.
- Charts are hand-rolled SVG/divs (`src/components/charts-inner.tsx`) with
  screen-reader data tables — no chart library ships at all, which keeps both
  the landing bundle and the build memory small.
- Fonts via `next/font` (Fraunces + Inter), CSS-variable theming so the accent
  colour in Settings re-skins the whole app without a reload framework.
- Middleware only gates auth cookies; it does no data fetching on the hot path.

## Security model

- Postgres RLS on **every** table: learners see only their own rows; published
  content is readable by anyone; writes to content require the `admin` role
  (`public.roles` + `is_admin()`), with a trigger preventing self-escalation.
- All mutations validate with shared Zod schemas; AI and contact endpoints are
  rate-limited in-process (per IP/user, 30/min and 5/10 min respectively —
  documented limits, swap for Redis/Upstash at scale).
- CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` headers on
  all routes; API keys exist only in server env vars.
- CSV import validates every row and requires an explicit preview → commit step.

## Offline design

1. First visit caches `/`, `/library`, `/offline`, manifest and static assets.
2. Navigations are network-first with cache fallback, then `/offline`.
3. Study sessions are built from the local store, so a cached deck works in a
   tunnel or on a plane; the header shows online/offline state live.
4. Reviews apply locally first — in hosted mode they are the same rows you'd
   upsert to `review_logs` / `user_word_state`.

## Known trade-offs

- In-process rate limiting resets on cold starts (fine for a single-region
  deploy; use a shared store at scale).
- `useAllWords()` reads the bundled catalogue (589 entries ≈ 300 KB parsed) —
  acceptable for this catalogue size; hosted mode would paginate from Postgres.
- Browser TTS quality varies by OS; the (optional) ElevenLabs/OpenAI adapter
  would slot in behind `SpeakButton`'s existing interface.
