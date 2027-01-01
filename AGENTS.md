# Agent Guidance

## Working In This Repository

Read [Architecture](documentation/ARCHITECTURE.md) and [Contributing](documentation/CONTRIBUTING.md) for the current layout and workflows. Inspect
the working tree before editing and preserve changes that belong to the user or another task. Follow more specific
`AGENTS.md` instructions when they apply; Next.js may generate local guidance under `src/next`.

Use the development shell for project tools: `nix develop --command <command>` works from the repository root. Prefer
the commands in `config.toml` and run checks appropriate to the change. Report the checks performed and distinguish
build, activation and live-service evidence.

## Boundaries

- Keep authored content, style tokens and fonts under `assets/`. Regenerate implementation-specific output instead of
  editing generated files by hand.
- Keep the shared database schema under `database/`. Both app implementations are intended to use the same contract; the
  Rust app and hosted progress sync are not implemented yet.
- Keep Next.js code, package and tests under `src/next`, the Rust workspace under `src/rust`, and Nix toolkits under
  `src/nix`.
- Put non-private application and toolchain defaults in `config.toml`. Keep secrets, private hosts and connection
  details out of tracked files and logs.
- Treat `next.gen.database`, Supabase commands that change state, `rust.stage` and `rust.deploy` as stateful operations.
  Run them only within the user's authorised scope.
