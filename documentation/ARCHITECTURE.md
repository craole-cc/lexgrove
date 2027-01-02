# Architecture

Lexgrove is a local-first vocabulary app. The current web implementation is Next.js; the Rust workspace contains
configuration and development tooling, and its app target is reserved. The two implementations are intended to share the
same authored content and database contract, while owning their own code and generated artefacts.

## Repository Layout

```text
design/assets/                  Brand assets (fonts)
configuration/main.toml         Master config: identity + sources (modular config in configuration/)
content/                        Authored content sources
data/external/                    Raw upstream datasets (gitignored)
data/internal/                    Schema, seeds, queries + built SQLite artifacts
documentation/                  Project guides and implementation documentation
code/typescript/                Next.js app, tests and JavaScript package
  app/                          App Router pages and API routes
  components/                   User interface components
  lib/                          Client state, scheduling and application logic
  generated/                    Content, styles and database seed for Next.js
  tests/                        Vitest and Playwright tests
code/rust/                      Cargo workspace and development scripts
code/nix/                       Nix configuration, toolkits and development shell
design/           Design tokens, themes + hooks
```

`flake.nix` is the Nix entry point. The JavaScript package, lockfile and `node_modules` live under `code/typescript`.
The Rust workspace manifest, lockfile and build output live under `code/rust`.

## Content And Styles

`content/` and `design/` are the authored sources. The Next.js content generator validates the content and emits
TypeScript modules and a PostgreSQL seed. The design system is truly platform-agnostic: flat named color tokens,
unitless scale steps (spacing, radius, border, z), motion values, structured shadows and font stacks in `tokens/`;
semantic `light`/`dark` themes and selectable accents in `themes/` referencing those tokens; and per-output adapter
settings in `hooks/` (today the CSS hook's rem-per-step). The styles generator is the web/CSS adapter: it resolves the
themes to the CSS variables components consume and emits CSS plus TypeScript theme data. The Ratatui, Tailwind and
TypeScript hooks declare future adapters for the same tokens. The outputs and generators live in
`code/typescript/generated`; edit the authored sources and regenerate rather than editing generated files. Freshness
checks compare the outputs with the generators.

The shared authored content is available to the Next.js package through its `#content/*` import mapping; fonts are
referenced directly from `design/assets/fonts/`. A future Rust app may produce its own content, design and database
artefacts from the same sources. Cross-implementation seed equivalence and deployment ownership have not yet been
implemented.

## State And Database

The Next.js learner store persists state in browser `localStorage`; its review logic includes an FSRS-inspired
scheduler. The service worker caches the app shell and handles offline navigation. These mechanisms do not require
Supabase.

SQLite is the canonical local store today: the dictionary corpus is a built SQLite artifact
(`data/internal/oewn.sqlite`, built from raw dumps cached unmodified in `data/external/`), and `data/internal/` (schema,
migrations, seeds, queries, built databases) is the contract the follow-up app schema and runtime store will build on.
`data/internal/schema.sql` retains the PostgreSQL/Supabase DDL as a deferred hosted option; the Next.js Supabase adapter
supports hosted authentication and server-side access where configured, and the seed runner applies its generated seed
through `DATABASE_URL`. The presence of a schema and authentication does not establish background synchronisation of
learner progress: a cross-device sync contract, conflict handling and a Rust database adapter remain future work.

Both implementations are intended to use the same logical database and schema for a given environment. Development,
staging and production should use separate databases. There is no Supabase CLI migration project in this repository yet;
installing the CLI does not apply the schema or establish migration history. See
[Next.js Database Setup](typescript/next/database.md) for current setup.

## Configuration And Secrets

The layered configuration in `configuration/` owns non-private defaults, including development host and port, feature
settings, the AI provider and toolchain versions. Next.js reads it in `next.config.ts`; public settings are included in
the app at build time. Environment values can override supported settings. `.env.example` documents private or
deployment-specific values; `.env` and `.env.local` must not be committed. The Groq API key and Supabase service-role
key are server-only.

The AI route uses the configured Groq provider when its key is available and otherwise returns built-in practice
responses. Its request limits are held in process memory, so they are not shared across server instances or restarts.

Layered resolution (master file, ordered sources, precedence) is specified in [Configuration](CONFIGURATION.md).

## Toolchains And Workflow

Nix provides the development shell and packages through `code/nix`. The shell commands are defined in
`configuration/toolchain/`; `.menu` lists the enabled commands. Configuration is parsed and grounded under
`code/nix/config`; toolkit modules under `code/nix/tools` build the shell, packages and checks from it. Supabase CLI
configuration is separate from private project credentials.

The Rust `scripts` crate provides `rust.stage` and `rust.deploy`. These commands perform Git and network operations;
consult their help and implementation before running them. The Rust app itself is not configured. See
[Contributing](CONTRIBUTING.md) for setup and checks, and [Agent Guidance](AGENTS.md) for repository-specific working
conventions.

The Rust `configuration` crate embeds application and development defaults from the layered repository configuration at
build time. Its environment helpers read values at runtime and use the configured application prefix
(`application.env_prefix`); `rust.stage` reads the derived `<prefix>_APP` selector. The Next.js app mirrors this:
`next.config.ts` injects the prefix from the master config at build time and server code derives its app-prefixed
variable names from it. The `macros` and `macros-proc` crates provide shared tracing and module export macros, adapted
from Source of Truth. The procedural macros require the configured nightly Rust toolchain. The configuration crate uses
the export macros for its environment accessors, and the scripts crate uses the shared tracing macros for child-process
diagnostics.
