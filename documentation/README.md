# Lexgrove

Lexgrove is a local-first vocabulary app with spaced repetition, study and practice modes, progress tracking, and an AI
tutor with a built-in fallback. The current app is built with Next.js; a Rust app is planned.

## Get Started

From the repository root, enter the Nix development shell and install the app's dependencies:

```bash
nix develop
typescript.next.dep
typescript.next.dev
```

The development URL comes from `toolchain.typescript.next.development` in `configuration/main.toml`. Run `.menu` inside
the shell to list available commands. Direnv users can allow `.envrc` instead of entering the shell manually.

Demo mode works without credentials. For hosted services or live AI, copy `.env.example` to `.env`, uncomment the values
you need and keep them private. Application defaults, including the AI provider and model, live in the layered
configuration in the top-level `configuration/` folder.

## Project Guides

- [Architecture](ARCHITECTURE.md): current boundaries, data flow and planned work.
- [Configuration](CONFIGURATION.md): layered config resolution design (master file, sources list, precedence).
- [Contributing](CONTRIBUTING.md): setup, generation, tests and workflows.
- [Agent Guidance](AGENTS.md): repository-specific instructions for agents.
- [Changelog](CHANGELOG.md): changes since the last recorded release.
- [Next.js Database Setup](typescript/next/database.md): schema and seed setup.

## Common Commands

These commands run inside `nix develop`:

```bash
typescript.next.dev             # start the Next.js development server
typescript.next.test            # run unit tests
typescript.next.test.e2e        # run browser tests
typescript.next.check.types     # check TypeScript
typescript.next.content         # regenerate content and the database seed
typescript.next.styles          # regenerate styles
rust.check.test      # test the Rust workspace
```

From outside the shell, use `nix develop --command` before the command. Run `nix build .#next` to build the Next.js Nix
package.

## Current Boundaries

The Next.js learner store uses browser local storage. Supabase authentication and the shared PostgreSQL schema are
available when configured, but cross-device progress synchronisation has not been established. The Rust workspace
currently contains development tooling; the Rust app target is reserved. See the architecture guide for the intended
shared database contract and its open work.
