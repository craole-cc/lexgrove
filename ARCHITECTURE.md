# Architecture & Decisions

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
- Catalogue seeding is data, not code: the content generator emits
  `database/generated-seed.sql` (freshness-checked by `pnpm content:check`), and
  `pnpm db:seed` applies it over a direct Postgres connection
  (`DATABASE_URL`). Without credentials it prints instructions and
  exits 0.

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
generators, the sitemap, and `pnpm db:seed` (via the generated
`generated-seed.sql`) all consume that same compiled catalogue — there is no
second copy to drift. Translations are a per-word record
(`{ es, fr, de, pt, ar, zh, ja, ru }` subset), so adding a language is adding
keys, never a schema change (and in Postgres it's rows in `word_translations`).

## Request / data flow

```text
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

## Layer layout & framework swapping

The repo is layered so the framework can be replaced without touching
the owned layers (this section folds the former `FRAMEWORK_SWAP.md`):

```text
assets/            owned sources (framework-agnostic)
  styles/**/*.toml, content/**/*.json
database/          schema.sql (canonical Postgres DDL) + generated-seed.sql (generated) + apply-seed.mjs
src/
  common/          shared web domains (consumed by every web impl)
    styles/        generate.mjs -> generated.css / accents / theme colors; theme.ts
    content/       generate.mjs -> generated TS modules; fallback.ts
  next/            the Next.js implementation (app/, components/, lib/,
                   proxy.ts, next.config.ts, public/)
  rust/            reserved for a future Rust implementation (not created yet)
```

- **`assets/`** — the only place visual values and content are authored
  (TOML styles; JSON content with per-group schemas). Code reaches it through the root-defined `#assets/*` imports map in `package.json`, not by counting `../` segments. (`src/next/app/layout.tsx` fonts are
  the exception: `next/font/local` only accepts filesystem-relative paths.)
- **`database/`** — canonical Postgres DDL + generated catalogue seed
  (`generated-seed.sql`, applied by the data-only runner `apply-seed.mjs` over
  `DATABASE_URL`). See decision #1 for the local-first rationale; apply
  methods and the `auth.users`/`auth.uid()` assumption live in
  `database/README.md`.
- **`src/common/`** — plain-Node generators plus the artifacts every web
  implementation consumes (`generated.css` can be served verbatim by any
  framework).
- **`src/next/`** — the Next.js implementation (`next <cmd> src/next`;
  root `.env` is loaded from `next.config.ts`). Imports are spelled
  `@/next/...` and `@/common/...` under one `@ -> src/` alias.
  `src/next/lib/supabase.ts` is the Next-side database adapter (auth +
  contact route); the app otherwise reads bundled generated content.

Coupling inventory (where a swap still touches): `next` imports in
~40 files; `lucide-react` ~20; `motion`/`framer-motion` ~6. A Rust
implementation would live in `src/rust/` (Leptos, Dioxus, Topcoat —
the framework choice stays behind this layering) and consume
`assets/`, `database/`, and the `src/common` artifacts. `theme.ts`
touches `document` directly, so a non-DOM target needs an adapter
behind the same `applyThemeMode`/`applyAccent` interface.

Rules that keep swapping cheap:

- No hex/rgb literals in components — colors come from CSS variables
  generated from `assets/styles` (the Google "G" logo brand fills in
  `src/next/components/auth-form.tsx` are the one deliberate exception).
- No content data outside `assets/content` + `src/common/content/generated`.
- No database access outside `database/` + the `src/next/lib/supabase.ts`
  adapter.
- Persisted state keys (`lexgrove-v1`, ...) are stable; shape changes go
  through migrations in `src/next/lib/store.tsx` `load()`.
