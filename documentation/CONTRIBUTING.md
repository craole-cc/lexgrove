# Contributing

## Set Up

Enter the Nix development shell from the repository root and install the Next.js dependencies:

```bash
nix develop
typescript.dep
```

Alternatively, enable direnv for `.envrc`. Run `typescript.dev` to start the app on the host and port in
`configuration/main.toml`. Demo mode does not require credentials. Copy `.env.example` to `.env` only if you need the
documented private or deployment-specific values. Keep credentials out of tracked files and logs.

Use `.menu` to see the shell commands. Outside the shell, prefix commands with `nix develop --command`, for example
`nix develop --command typescript.test`.

## Make Changes

Read [Architecture](ARCHITECTURE.md) before changing a boundary shared by the implementations. Make content and style
edits in `content/`, `styles/` or `assets/fonts/`; regenerate the Next.js outputs with `typescript.content` or
`typescript.styles`. The content command also regenerates the Next.js database seed. Do not edit generated artefacts by
hand.

`data/internal/schema.sql` is the retained Postgres/Supabase schema, deferred in favour of SQLite as the canonical local
store (see [Database Setup](typescript/database.md)). A Supabase CLI project and migration history have not been set up;
do not assume `supabase db push` applies this file. The seed command `typescript.database` connects to the database
named by `DATABASE_URL` and writes data. Use it only when you intend to change that database.

## Check Changes

Choose checks that cover the change. These commands run inside `nix develop`:

```bash
typescript.check.content       # generated content and database seed
typescript.check.styles        # generated styles
typescript.check.types         # TypeScript
typescript.lint                # JavaScript and TypeScript lint
typescript.test                # Vitest unit tests
typescript.test.e2e            # Playwright browser tests
typescript.build               # Next.js production build
rust.check               # Rust workspace check
rust.check.test          # Rust workspace tests
rust.check.clippy        # Rust workspace lint
nix.fmt                  # format project files
nix.lint                 # Nix flake checks
```

`nix.fmt` writes changes. Playwright starts a development server using the port in `configuration/main.toml` and writes
output under `code/typescript/log/playwright`. Run `nix build .#next` to check the Nix package when packaging or
dependencies change. A successful build is not evidence of deployment or a live service.

## Staging And Deployment

`rust.stage` synchronises the staging branch and normally starts the selected app; `rust.deploy` gates and promotes
staging to main. Both can change Git or remote state. Inspect `rust.stage --help` and `rust.deploy --help`, and run them
only when the operation is intended. The Rust app target is not yet available.
