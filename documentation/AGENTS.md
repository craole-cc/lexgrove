# Agent Guidance

## Working In This Repository

Read [Architecture](ARCHITECTURE.md) and [Contributing](CONTRIBUTING.md) for the current layout and workflows. Inspect
the working tree before editing and preserve changes that belong to the user or another task. Read
[Next.js Agent Guidance](typescript/next/AGENTS.md) when working under `code/typescript/next`; Next.js may also generate
local guidance there.

Use the development shell for project tools: `nix develop --command <command>` works from the repository root. Prefer
the commands in `configuration/main.toml` and run checks appropriate to the change. Report the checks performed and
distinguish build, activation and live-service evidence.

## Boundaries

- Keep authored content in `content/`, style tokens in `styles/` and fonts in `assets/fonts/`. Regenerate
  implementation-specific output instead of editing generated files by hand.
- Keep the shared database schema and built SQLite artifacts under `data/internal/` (raw upstream datasets only in
  `data/external/`). Both app implementations are intended to use the same contract; the Rust app and hosted progress
  sync are not implemented yet.
- Keep Next.js code, package and tests under `code/typescript/next`, the Rust workspace under `code/rust`, and Nix
  toolkits under `code/nix`.
- Put non-private application and toolchain defaults in `configuration/main.toml`. Keep secrets, private hosts and
  connection details out of tracked files and logs.
- Treat `typescript.next.database`, `typescript.next.oewn`, Supabase commands that change state, `rust.stage` and
  `rust.deploy` as stateful operations. Run them only within the user's authorised scope.
- Keep throwaway agent clones in a sibling `temp/` directory (for example `../temp/<topic>`) and remove them when
  finished, so stale clones do not accumulate. The shared Open English WordNet corpus also lives there; see
  [Next.js Database Setup](typescript/next/database.md).
