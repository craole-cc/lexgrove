# Lexgrove: _Grow Your Words_

Lexgrove is a vocabulary-building app: FSRS spaced repetition, five card types,
practice games, an AI coach with a built-in fallback, progress analytics,
achievements, an admin area and PWA offline study — running **with zero
configuration** in a local-first demo mode. English is the current focus
(225+ phrasal verbs, 310+ core words and 52 idioms for CEFR A1–C1 learners);
other languages, translation, lessons and exercises are planned as the grove grows.

Source: [https://github.com/craole-cc/lexgrove](https://github.com/craole-cc/lexgrove)

![Stack](https://img.shields.io/badge/Next.js-15-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue) ![Tailwind](https://img.shields.io/badge/TailwindCSS-v4-38bdf8)

## Quick start (works with no credentials)

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

That is it. In demo mode:

- accounts are created locally in your browser (magic-link / Google buttons create a
  real learner session on the device and say so clearly),
- progress, word states, streaks and settings persist in `localStorage`,
- the AI Coach uses a deterministic built-in practice mode,
- every feature — study, games, library, dashboard, admin — is fully functional.

Add Supabase + AI keys (below) to turn it into the hosted multi-user product.
See [ARCHITECTURE.md](./ARCHITECTURE.md) for why this design was chosen.

## Nix (flake)

Everything — Node 22, pnpm, and Chromium for the Playwright suite — is provided
by the flake, pinned by `flake.lock` (nixpkgs `nixos-25.11`). No global Node or
pnpm installation is required.

```bash
# Interactive dev shell (or with direnv: allow . — .envrc is provided)
nix develop
pnpm install
pnpm dev            # http://localhost:3000
pnpm test           # unit tests
pnpm test:e2e       # uses the Nix Chromium via PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH

# Build the production app as a Nix package (Next.js standalone output)
nix build           # result/bin/lexgrove  (honours PORT/HOSTNAME env vars)

# Or run it directly
nix run             # serves on http://localhost:3000

# Type-check / lint / tests without entering a shell
nix flake check
```

Notes:

- The package build is hermetic: JavaScript dependencies come from
  `pnpm-lock.yaml` via `fetchPnpmDeps`, and fonts are self-hosted
  (`src/assets/fonts`), so the build needs no network access.
- After editing dependencies, run `pnpm install` to refresh `pnpm-lock.yaml`,
  then `nix build` once — if the deps hash in `flake.nix` is stale, the error
  prints the new hash to paste in.
- Build on the same platform you deploy to: pnpm installs native optional
  dependencies (SWC, sharp) for the build platform only.
- Optional hosted features are still env-driven — copy `.env.example` to
  `.env.local` inside the shell exactly as in the non-Nix flow.

## Seeded content

| Content         | Count                                                     | Notes                                                          |
| --------------- | --------------------------------------------------------- | -------------------------------------------------------------- |
| Phrasal verbs   | 225                                                       | meaning, separability, transitivity, register, 2 examples each |
| Core vocabulary | 312                                                       | IPA, part of speech, definition, 2 examples, CEFR A1–C1        |
| Idioms          | 52                                                        | meaning, origin note, 2 examples                               |
| Translations    | ES/PT/FR/DE for everything; AR/ZH/JA/RU for 76 core words | structured per-word, extensible                                |

Counts are asserted by `pnpm content:generate` and covered by a unit test.

## Environment variables

Copy the template and fill in what you have — everything is optional:

```bash
cp .env.example .env.local
```

| Variable                        | Required for                            | Notes                                                                                                                                                       |
| ------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`           | Correct canonical/OG URLs in production | defaults to `http://localhost:3000` — set it to your production domain in your host's env vars once you have one (Supabase redirect URLs must match it too) |
| `NEXT_PUBLIC_SUPABASE_URL`      | Hosted auth + database                  | enables magic links & Google OAuth                                                                                                                          |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Hosted mode (browser)                   | safe to expose; RLS protects data                                                                                                                           |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server-side Supabase client only        | **secret** — bypasses RLS; server-side only                                                                                                                 |
| `SUPABASE_URL`                  | Server-side scripts                     | optional alias                                                                                                                                              |
| `DATABASE_URL`                  | `pnpm db:seed` only                     | **secret** — direct Postgres connection string (Supabase: Settings → Database)                                                                              |
| `AI_API_KEY`                    | Live AI Coach responses                 | unset ⇒ built-in fallback answers                                                                                                                           |
| `AI_BASE_URL` / `AI_MODEL`      | Any OpenAI-compatible provider          | defaults: OpenAI `gpt-4o-mini`                                                                                                                              |
| `NEXT_PUBLIC_ENABLE_BILLING`    | Pro checkout UI                         | off by default; pricing shows “join free”                                                                                                                   |
| `NEXT_PUBLIC_ENABLE_AI`         | Hiding the AI Coach                     | set `false` to disable                                                                                                                                      |

## Supabase setup (hosted mode)

1. Create a free project at [supabase.com](https://supabase.com).

2. SQL Editor → paste and run `database/schema.sql`
   (or `supabase db push` with the Supabase CLI).

3. Authentication → Providers: enable **Email** (magic link) and **Google**
   (create a Google OAuth client in Google Cloud, add its secret, and add your
   app URL + `/login` to the authorized redirect URIs).

4. Put the project URL + anon key in `.env.local`.

5. Seed the content (idempotent — safe to re-run):

   ```bash
   pnpm db:seed        # applies database/generated-seed.sql over DATABASE_URL
   ```

6. Make yourself an admin:
   `update public.roles set role = 'admin' where user_id = '<your-uuid>';`
   (or run the same update on `profiles.role`).

7. Deploy (below) and add the production URL to Supabase Auth redirect URLs.

Local data model: `profiles`, `roles`, `words`, `word_examples`,
`word_translations`, `decks`, `deck_words`, `user_word_state`, `review_logs`,
`study_sessions`, `achievements`, `user_achievements`, `daily_challenges`,
`challenge_results`, `contact_messages`. **RLS is enabled on every table** with
own-row policies for learner data, public-read for published content, and
admin-only writes — see the migration for the full policy set. A trigger blocks
learners from escalating their own role.

## Scripts

```bash
pnpm dev            # development server (Turbopack-capable Next 15)
pnpm build          # production build
pnpm start          # run the production build
pnpm lint           # ESLint (Next core-web-vitals + TS)
pnpm typecheck      # tsc --noEmit (strict)
pnpm test           # Vitest unit tests (SRS, answers, streaks, content)
pnpm test:e2e       # Playwright end-to-end (install browsers once, see below)
pnpm db:seed        # apply generated-seed.sql to Postgres (needs DATABASE_URL)
```

Playwright browsers (one-time): `pnpm exec playwright install chromium`

## Project structure

```text
src/
  app/                  App Router pages (landing, auth, onboarding, placement,
                        library, study, dashboard, practice, progress, settings,
                        ai, admin, legal, contact, offline, api routes, sitemap…)
  components/           ui/ (shadcn-style primitives) + feature components
  lib/
    srs.ts              pure FSRS-inspired scheduler (unit-tested)
    answers.ts          tolerant answer checking
    streak.ts           timezone-aware streaks (Intl)
    session.ts          study-session builder + card generators
    data/               the bundled content: phrasal-data.ts, vocab-data.ts,
                        idioms-data.ts, extra-translations.ts → content.ts
    store.tsx           local-first state (Context + localStorage), FSRS writes,
                        achievements, settings/theme application
    ai-fallback.ts      offline AI Coach behaviour
    stats.ts            mastery, retention, activity series, deck mastery
    supabase.ts         optional Supabase clients (null in demo mode)
    validation.ts       Zod schemas shared by client + server
database/               Postgres schema (schema.sql) + generated seed data (generated-seed.sql);
                          apply instructions in database/README.md
tests/                  Vitest unit tests + Playwright e2e specs
public/                 PWA manifest, icons, service worker
```

## Deploying to Vercel

1. Push the repository to GitHub.
2. In [vercel.com](https://vercel.com) → _Add New → Project_ → import the repo.
3. Environment variables: add `NEXT_PUBLIC_APP_URL` (your production URL) and,
   for hosted mode, the Supabase + AI variables from `.env.example`.
4. Deploy. Vercel runs `pnpm build` automatically (Framework Preset: Next.js).
5. In Supabase → Authentication → URL Configuration, add
   `https://<your-domain>/login` to redirect URLs (and Google provider settings).
6. Run `pnpm db:seed` once from your machine with `DATABASE_URL` set, or from
   Vercel's CLI with env vars present.
7. Optional: custom domain → set `NEXT_PUBLIC_APP_URL` to it and redeploy.

The PWA manifest and service worker are served from `/manifest.webmanifest` and
`/sw.js`; after deployment, verify installability in Chrome DevTools →
Application → Manifest.

## Testing

- **Unit (Vitest):** FSRS scheduling properties (Again < Hard < Good < Easy intervals,
  lapse handling), answer normalisation (case/spaces/punctuation/contractions),
  edit-distance closeness, timezone streaks (including DST edges), blank-out
  generation, daily-challenge determinism, and content count/quality gates.
- **E2E (Playwright):** sign-up → onboarding → study a session → dashboard updates;
  settings change (theme/accent/daily goal persist); daily challenge completion.
  Run with `pnpm test:e2e` (starts its own dev server on port 3100).

## Accessibility & quality notes

- WCAG 2.2 AA targets: semantic landmarks, skip link, labelled controls, visible
  focus, `aria-live` feedback during study, full keyboard flow (Space/1–4/Enter,
  ⌘K palette), 44px targets, `prefers-reduced-motion` support.
- SEO: per-page metadata, `next/og` social image, dynamic sitemap (includes every
  word page), robots.txt, JSON-friendly headings.
- Security: CSP + nosniff headers, Zod validation on every server/action boundary,
  per-IP rate limits on AI and contact endpoints, no secrets in client bundles
  (AI + service-role keys are server-only).

## Credentials you will need (only for hosted features)

- **Supabase** project (URL + anon key + service-role key) — hosted auth/DB.
- **Google OAuth** client — Google sign-in.
- **AI provider key** (OpenAI-compatible) — live AI Coach; fallback works without.
- **Stripe** — only if you enable billing; `NEXT_PUBLIC_ENABLE_BILLING=false`
  keeps pricing honest (“join free”) until then.

## Known limitations (honest list)

- Demo mode is per-device by design; hosted sync uses the Supabase schema above
  (the client writes go through the same state shape — wiring a background sync
  worker is the natural next step and is documented in ARCHITECTURE.md).
- The reminder is in-app/browser-notification based; true push needs a push
  service (VAPID) which is out of scope for a single deployable bundle.
- Translations for AR/ZH/JA/RU cover the 76 most common words; the other four
  languages cover every entry. The data structure makes adding languages trivial.
- FSRS here is a faithful, documented simplification (see ARCHITECTURE.md), not
  the exact upstream optimiser output.
