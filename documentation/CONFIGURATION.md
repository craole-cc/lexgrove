# Configuration

Design for layered configuration resolution: a small master file defines the application identity and an ordered list of
config sources; every toolchain (Nix, Rust, Next.js) resolves the same list the same way and deep-merges what it finds.
The modular split and all three resolvers have landed: the former root `config.toml` now lives as keys-as-folders files
under `configuration/`, merged by the master sources list; each folder may also carry an entry file holding its own
values and governing its contents (see Entry Files). Templated (XDG/system) sources are runtime-only and are skipped by
the build-time loaders.

## Principles

- One parsable source of truth per layer; no toolchain hardcodes values another could read.
- Rebranding is a master-file edit plus a rebuild: identity and derived names follow from it.
- Resolution is deterministic and testable: the effective layer stack can be enumerated ("trace") and must agree across
  toolchains for the same fixture tree.
- Secrets never enter layered config files. Credentials stay in `.env` (see
  [Architecture](ARCHITECTURE.md#configuration-and-secrets)); these layers hold non-private defaults only.
- Builds stay hermetic: package builds see committed layers only. Machine-local layers (gitignored files, XDG dirs)
  affect development shells and runtime, never packaged output.

## Master File (Bootstrap Anchor)

Every toolchain first locates the master file by walking up from its working directory to the first ancestor whose
`configuration/` folder holds an entry file (by the precedence in Entry Files below; `main.toml` in this repository).
That fixed folder, the entry names, the schema keys below, and the template variables are the only hardcoding in the
whole design — everything else is data.

```toml
[application]
name = "Lexgrove"
slug = "lexgrove"
short = "Lex"
env_prefix = "LEX"
description = "grow your vocabulary learning web app"

[config]
# Highest priority first (PATH-like). Each entry is a file or a folder.
sources = [
  "../config.local.toml",
  "../config.toml",
  "../.config.toml",
  "../config.jsonc",
  "../.config.jsonc",
  ".",
  "{xdg_config}/{slug}",
  "{xdg_config_dirs}/{slug}",
  "/etc/{slug}",
]
```

The master always applies as the bottom layer, so identity (`[application]`) is defined even when no other layer exists.
It is excluded when its own folder (`.`) expands, since it has already been applied. Identity values from the master
also expand the templates below, so the list itself survives a rebrand.

## Sources: Files, Folders, Priority

The list is ordered like `PATH`: earlier entries have higher priority. Resolution deep-merges all matching layers from
lowest to highest priority; per key, the highest-priority layer that sets it wins. Tables merge recursively; scalars and
arrays replace wholesale.

- **File entries** (for example `../config.toml`) contribute that one file, if it exists. Missing entries are skipped,
  not errors.
- **Folder entries** (for example `.` or `{xdg_config}/{slug}`) contribute every supported config file beneath them,
  recursively (depth-first, siblings sorted by name, applied in that order). A folder file's key path is its directory
  path below the folder plus its file stem — `configuration/toolchain/typescript/commands/app/next/dev.toml` merges at
  `toolchain.typescript.commands.app.next.dev`. A file listed _above_ a folder therefore overrides every file the folder
  expands to, per key; moving entries in the master list is the only ordering rule.
- **Relative entries** resolve against the master file's directory (`.` is the `configuration` folder, `..` is the
  repository root). The repository root itself is never a folder entry — its many unrelated tool files (`.typos.toml`
  and friends) must not be ingested; root config files are named individually instead.
- **Templates**: `{slug}` expands from `[application]`; `{xdg_config}` is `$XDG_CONFIG_HOME` or `~/.config`;
  `{xdg_config_dirs}` expands each `$XDG_CONFIG_DIRS` entry in place (default `/etc/xdg`).
- **Runtime environment variables** derived from `application.env_prefix` (see `LEX_*` today) sit above all sources, as
  they already do for the keys they override.

### Entry files

Any configuration folder may carry an entry file, selected by stem and extension: `main` > `_` > `mod` > `index` >
`default`, then `toml` > `jsonc` > `json` > `yaml` (so `main.yaml` beats `_.toml`); the first one present is the
folder's entry and the rest are not entries. The entry file:

- merges at the folder's own key path (never at a stem key), holding the folder's own scalars — this replaces the former
  sibling pattern where `configuration/toolchain/typescript/next.toml` merged at `toolchain.typescript.next`; the file
  now lives at `configuration/toolchain/typescript/next/mod.toml`;
- is applied first (lowest) within its folder's expansion, so the files beneath it layer above it;
- may declare a top-level `sources` list (highest priority first, entries relative to the folder, `PATH`-like) to govern
  that folder: listed files merge at the folder's key path in list order, listed folders expand recursively at their
  relative key path, and unlisted files are excluded. The `sources` directive is consumed by the resolver and never
  merged. Entries containing `{` (templates) or escaping the folder are skipped. Without `sources`, the folder expands
  alphabetically as before.

Entry-named files that lose the precedence race are ordinary files: they merge at their stem key like any other file
(`configuration/toolchain/rust/default.toml` merges at `toolchain.rust.default`; it is not an entry while
`configuration/toolchain/rust/mod.toml` exists).

Supported formats in folder expansion and file entries: TOML, JSONC, JSON and YAML, parsed by all three toolchains (Nix
via `code/nix/lib/trivial.nix`, which converts JSONC via `json5` and YAML via `yq`). Entry files and the master file may
use any of these extensions; precedence is by entry stem first, then extension.

## Per-Toolchain Notes

- **Nix** reads the master from the flake tree, so only committed layers participate: a gitignored `config.local.toml`
  is invisible to flake evaluation and therefore to package builds and the dev shell alike. Parsing reuses
  `parseTOML`/`parseJSON` from `code/nix/lib/trivial.nix`; deep merge follows `lib.recursiveUpdate` semantics.
- **Rust** anchors repo-root detection on the `configuration/` entry file in the configuration crate's `build.rs` (with
  `flake.nix` and `data/internal/schema.sql` as secondary markers). At build time it embeds the merged committed layers.
  The embedded identity (slug, env prefix) also lets a future installed binary find the `$XDG_CONFIG_HOME/<slug>/` entry
  file at runtime without a repository around it.
- **Next.js** `next.config.ts` locates the master by walking up, parses and merges the repo layers at build time, and
  injects derived values exactly as today (`APP_ENV_PREFIX` and friends). The shared JS resolver
  (`code/typescript/next/scripts/resolve-config.mjs`, also used by Playwright, the dev script and the OEWN importer)
  handles JSONC without new dependencies. Runtime routes keep using real environment variables.

The visible divergence is deliberate: locals and XDG layers affect Rust/Next development and runtime, while Nix and
package builds see committed layers only.

## Implementation Status

- `configuration/main.toml` holds the `[application]` identity and the default `sources` list; the former root
  `config.toml` is split into keys-as-folders files under `configuration/` and deleted.
- Per-directory entry files are implemented in all three resolvers: each folder's first entry file by precedence (`main` >
  `_` > `mod` > `index` > `default`, then `toml` > `jsonc` > `json` > `yaml`) merges at the folder's key path and may
  declare its own `sources`; the former sibling `<key>.toml` files now live inside their folders as `mod.toml`. The JS
  resolver unit tests cover precedence, stem fallback for losing entry names, and per-folder `sources` inclusion and
  order.
- All three resolvers (Nix `code/nix/config/resolve.nix`, Rust `configuration/build.rs`, JS
  `code/typescript/next/scripts/resolve-config.mjs`) implement the same expansion, key-path wrapping and deep merge.
  Equivalence with the old single file is covered by the Rust generated-values test (merged snapshot) and the JS
  resolver unit tests; the Nix dev shell menu and banner exercise the merged toolchain config. Master-file discovery for
  Nix lives in `code/nix/config/discover.nix`, over the shared stem/extension lists in `code/nix/config/entry.nix`.
- Runtime-only layers (templated XDG/system sources) and installed-binary discovery remain future work (see Open
  Questions).

## Open Questions

- Installed-runtime discovery beyond the compiled-in identity fallback (for example a derived `<prefix>_CONFIG` pointer
  variable) — only needed once the app ships outside a checkout.
- Whether folder expansion should honour per-folder ignore files (for example a stray `*.local.toml` inside
  `configuration/` intended for one machine); per-folder entry `sources` lists give explicit inclusion control where
  wanted, and the files-list `config.local.toml` entry covers the common case for now.
