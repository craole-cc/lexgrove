# Framework swap notes

Lexgrove is organized so the framework layer can be replaced without
touching the owned layers. This file records where the coupling lives
and where a second implementation would go.

## Layout

```
assets/            owned sources (framework-agnostic)
  styles/**/*.toml, content/**/*.json
database/          schema.sql (canonical Postgres DDL) + seed.ts
src/
  common/          shared web domains (consumed by every web impl)
    styles/        generate.mjs → generated.css / generated-accents.ts /
                   generated-colors.ts; theme.ts (DOM runtime)
    content/       generate.mjs → generated/{types,collections,index}.ts;
                   fallback.ts (AI-coach fallback copy)
  next/            the Next.js implementation (app/, components/, lib/,
                   proxy.ts, next.config.ts, public/)
  rust/            future Rust implementation (not created yet)
```

- **`assets/` — owned sources.** `assets/styles/**/*.toml` (color
  primitives/semantic roles/accents, typography, effects) and
  `assets/content/**/*.json` (words, translations, collections, with
  per-group `schema.json`) are the only places visual values and
  content are authored.
- **`database/` — owned schema + seeder.** `schema.sql` is plain
  Postgres DDL (tables mirror the local state shape; RLS assumes
  Supabase-style `auth.users`/`auth.uid()` — see `database/README.md`).
  `seed.ts` upserts the generated catalogue; its supabase-js REST
  transport is the one documented swap point.
- **`src/common/` — shared domains.** The generators are plain Node
  `.mjs` and emit the artifacts every web implementation consumes:
  `generated.css` (served as-is by any impl), generated TS content
  modules (Next), and `theme.ts` (`applyThemeMode`/`applyAccent`).
- **`src/next/` — the Next.js implementation.** Run via
  `next <cmd> src/next`; its `tsconfig.json` extends the root one.
  `src/next/lib/` holds Next-side services (React store, supabase
  client adapter). `@/…` imports are deliberately spelled
  `@/next/…` / `@/common/…` so one `@ → src/` alias works everywhere.
- **`src/rust/` — reserved.** A future Rust implementation (Leptos,
  Dioxus, Topcoat, …) would live here and consume `assets/`,
  `database/`, and the `src/common` generated artifacts. The Rust
  framework choice is expected to sit behind the same layering —
  domain logic should not depend on the web framework's types.

## Coupling inventory (current)

- `next` imports (routing, fonts, metadata, images): ~40 files.
- `lucide-react` icons: ~20 files.
- `motion` / `framer-motion`: ~6 files.

## What a swap still touches

- Every `next/*` import site (routing, `next/font`, metadata/viewport
  exports, `next/image`, middleware in `src/next/proxy.ts`).
- The two generators are plain Node `.mjs` — they run unchanged under
  any framework; only their output targets would move if the new
  framework prefers different conventions.
- `theme.ts` touches `document` directly; a non-DOM target would need
  an adapter behind the same `applyThemeMode` / `applyAccent` interface.
- Database access: `database/seed.ts` (service role, tooling only) and
  `src/next/lib/supabase.ts` (Next-side client factory used by auth +
  the contact route). The app otherwise reads bundled generated content.

## Rules that keep the swap cheap

- No hex/rgb literals in components — colors come from CSS variables
  generated from `assets/styles` (the Google "G" logo in
  `src/next/components/auth-form.tsx` is the one deliberate exception:
  brand colors).
- No content data outside `assets/content` + `src/common/content/generated`.
- No database access outside `database/` + the `src/next/lib/supabase.ts`
  adapter.
- Persisted state keys (`lexgrove-v1`, …) are stable; shape changes go
  through migrations in `src/next/lib/store.tsx` `load()`.
