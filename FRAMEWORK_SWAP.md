# Framework swap notes

Lexgrove is organized so the framework layer can be replaced without
touching the owned layers. This file records where the coupling lives.

## Layers

- **`assets/` — owned sources (framework-agnostic)**
  - `assets/styles/**/*.toml` — color primitives/semantic roles/accents,
    typography, effects. The only place visual values are authored.
  - `assets/content/**/*.json` — words, translations, collections, with
    per-group `schema.json` validation.
- **`src/styles/` — styles domain**
  - `generate.mjs` compiles the TOML assets into `generated.css`,
    `generated-accents.ts`, `generated-colors.ts` (all three are
    generated — never edit by hand; run `pnpm styles:generate`).
  - `theme.ts` is the hand-written runtime half: `applyThemeMode` /
    `applyAccent` / `ACCENTS` / `GROVE_ACCENT`.
- **`src/content/` — content domain**
  - `generate.mjs` validates the JSON assets against their schemas and
    emits `generated/{types,collections,index}.ts`; `fallback.ts` holds
    the deterministic AI-coach fallback copy.
- **`database/` — owned schema + seeder**
  - `schema.sql` is the canonical Postgres DDL (tables mirror the local
    state shape; RLS policies assume Supabase-style `auth.users`/`auth.uid()`).
  - `seed.ts` upserts the generated catalogue (service role). Transport is
    supabase-js REST today — the one documented swap point.
- **`src/app/`, `src/components/` — framework/UI layer** (the Next.js
  implementation; a future Rust implementation would live in a top-level
  `rust/` crate and consume `assets/` + `database/`).
- **`src/lib/` — slim shared services** (store, srs, stats, storage,
  validation…). No content data, no style values.

## Coupling inventory (current)

- `next` imports (routing, fonts, metadata, images): ~40 files.
- `lucide-react` icons: ~20 files.
- `motion` / `framer-motion`: ~6 files.

## What a swap still touches

- Every `next/*` import site (routing, `next/font`, metadata/viewport
  exports, `next/image`, middleware in `src/proxy.ts`).
- The two generators are plain Node `.mjs` — they run unchanged under
  any framework; only their output targets would move if the new
  framework prefers different conventions.
- `src/styles/theme.ts` touches `document` directly; a non-DOM target
  (React Native, SSR-only) would need an adapter behind the same
  `applyThemeMode` / `applyAccent` interface.
- Database access: `database/seed.ts` (service role, tooling only) and
  `src/lib/supabase.ts` (Next-side client factory used by auth + the
  contact route). The app otherwise reads bundled generated content.

## Rules that keep the swap cheap

- No hex/rgb literals in components — colors come from CSS variables
  generated from `assets/styles` (the Google "G" logo in `auth-form.tsx`
  is the one deliberate exception: brand colors).
- No content data outside `assets/content` + `src/content/generated`.
- Persisted state keys (`lexgrove-v1`, …) are stable; shape changes go
  through migrations in `src/lib/store.tsx` `load()`.
