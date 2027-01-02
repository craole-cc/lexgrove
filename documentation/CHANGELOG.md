# Changelog

Notable changes are recorded here as they are prepared for release. This file starts with the current unreleased work;
earlier release history has not been reconstructed.

## Unreleased

### Added

- Added a Supabase CLI toolchain and commands to inspect its version, local status and migrations.
- Documented the planned layered configuration resolution design (`.config/mod.toml` master file, PATH-like sources
  list) in [Configuration](CONFIGURATION.md) — implemented across the Nix, Rust and Next.js loaders.
- Added contributor and agent guidance for the current repository layout.
- Added a local Open English WordNet 2025 corpus (`database/oewn.sqlite`, built by `next.oewn`) as the primary
  dictionary source for words outside the curated collection; the that_word live lookup remains a fallback.
- Added per-directory configuration entry files (`_.toml`, `mod.toml`, `index.toml`, `default.toml` by precedence): a
  folder's entry holds its own values at the folder's key path and may declare its own `sources` list, honoured by the
  Nix, Rust and Next.js loaders; the eleven sibling `<key>.toml` files moved inside their folders as `mod.toml`.
- Added `main.toml` as the highest-precedence configuration entry name and renamed the master file to
  `.config/main.toml`; all five entry names (`main.toml`, `_.toml`, `mod.toml`, `index.toml`, `default.toml`) are
  recognised in every config folder by the Nix, Rust and Next.js loaders.

### Changed

- Moved the Next.js package, tests, tooling configuration and generated content, styles and database seed under
  `src/next`.
- Moved the Rust workspace and Nix toolkits under `src/rust` and `src/nix`.
- Centralised non-private application and toolchain defaults in `.config/`, including the AI tutor provider, model and
  request limit.
- Renamed the configuration file from `.app.toml` to `config.toml`, refactored Nix configuration loading under
  `src/nix/config`, and modularised all configuration into `.config/` (keys as folders) behind the `.config/mod.toml`
  master sources list; shell messages now derive the filename from `config.paths.config.app`.
- Documented sharing one Open English WordNet corpus between clones via a sibling `temp/` directory, with throwaway
  clones kept there and cleaned up regularly.
- Derived app-prefixed environment variable names from `application.env_prefix` in the master config in both apps
  (`next.config.ts` injects the prefix for Next.js, as the Rust `configuration` crate already did).
- Kept private credentials and host details in `.env`, with setup guidance in `.env.example`.
- Updated the architecture guide to distinguish current local-first behaviour from planned shared-database and Rust app
  work.
- Shell help now refers to the actual `.config/` entry file in use (for example `.config/main.toml`) instead of a stored
  path value; the `paths.config.app` setting was removed.
- The Nix configuration resolver now inherits its helpers from the `lib` namespaces instead of calling `builtins`
  directly.
- Unified config entry discovery across all loaders: entry stems (`main`, `_`, `mod`, `index`, `default`) by extension
  (`toml`, `jsonc`, `json`, `yaml`) in every folder, with Nix master discovery in `src/nix/config/discover.nix`; Rust
  and Next.js now parse YAML too.
- Lifted configuration out of the hidden `.config/` folder to the top-level `configuration/` folder, and authored
  content and style tokens from `assets/content/`/`assets/styles/` to top-level `content/`/`styles/` (`assets/fonts/`
  stays); loaders, generators, import mappings and documentation follow the new layout.
- Renamed the top-level `src/` directory to `code/` (`code/next`, `code/nix`, `code/rust`, `code/python`);
  `paths.code.root` now points at `code`, and crate-internal `src/` directories are unchanged.
- Restructured `styles/` into language-agnostic `tokens/` (`colors.toml` merging primitives, semantic roles and accents;
  `type.toml` font roles; new `spacing.toml` abstract spacing scale plus radii) and web-specific `web/shadows.toml`,
  with `tui/`/`gui/` reserved as placeholder platform adapters. The styles generator reads both layers and now accepts
  `oklch()` colors; generated CSS gained `--spacing-*` variables, all existing variables unchanged.
- Moved `database/` to the SQLite-first `data/` layout: schema (retained Postgres/Supabase DDL, deferred) plus
  migrations/seeds/queries placeholders and built SQLite artifacts (OEWN corpus) under `data/internal/`; raw unmodified
  upstream dumps only under gitignored `data/external/` (the OEWN importer caches its download there). `paths.db` became
  `paths.data`; docs frame SQLite as canonical with Supabase deferred. No new app schema or runtime store yet.
- Renamed `code/next/` to `code/typescript/next/` and the toolchain from `next` to `typescript` (commands are now
  `typescript.next.*`, app target `typescript.next`; settings moved to `toolchain.typescript.next`, commands to
  `toolchain.typescript.commands.*.next.*`), and added the `code/dart/` placeholder (`flutter/` for the future Flutter
  app). Layout-only: app code, generated outputs and behaviour are unchanged apart from paths.
- Flattened `code/typescript/next/` to `code/typescript/` and dropped the `next` framework nesting from the toolchain:
  settings and commands now live directly under `typescript` (aliases `typescript.dev`, `typescript.test`,
  `typescript.check.types`, ...; `paths.code.typescript` datum; stage target `typescript`, with
  `--typescript-next`/`--next` and the `typescript.next` app name kept as legacy aliases).
- Rewired the styles generator to the new `configuration/design/` system (flat hex color tokens, unitless scales,
  motion, structured shadows, font stacks; `light`/`dark` semantic themes and accents as token references; per-output
  `hooks/`, with the CSS hook driving rem conversion) and renamed the shell commands to `typescript.design` /
  `typescript.check.design`. The generator is now the web/CSS adapter over those tokens; the stale `paths.styles` datum
  is removed, and dark-mode accent blocks now use each accent's dark `bg` token.
