# Configuration

Design for layered configuration resolution: a small master file defines the application identity and an ordered list of
config sources; every toolchain (Nix, Rust, Next.js) resolves the same list the same way and deep-merges what it finds.
This document records the design; implementation follows per toolchain. Until then, behaviour is unchanged: a single
committed `config.toml` at the repository root, read by fixed path (Nix from the flake root, Rust's `build.rs` by
repo-root detection, `next.config.ts` relative to `src/next`).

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

Every toolchain first locates the master file by walking up from its working directory to
`<ancestor>/.config/main.toml`. That fixed path, the schema keys below, and the template variables are the only
hardcoding in the whole design — everything else is data.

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
  recursively, sorted by path and applied in that order within the folder. A file listed _above_ a folder therefore
  overrides every file the folder expands to, per key; moving entries in the master list is the only ordering rule.
- **Relative entries** resolve against the master file's directory (`.` is the `.config` folder, `..` is the repository
  root). The repository root itself is never a folder entry — its many unrelated tool files (`.typos.toml` and friends)
  must not be ingested; root config files are named individually instead.
- **Templates**: `{slug}` expands from `[application]`; `{xdg_config}` is `$XDG_CONFIG_HOME` or `~/.config`;
  `{xdg_config_dirs}` expands each `$XDG_CONFIG_DIRS` entry in place (default `/etc/xdg`).
- **Runtime environment variables** derived from `application.env_prefix` (see `LEX_*` today) sit above all sources, as
  they already do for the keys they override.

Supported formats in folder expansion and file entries: TOML and JSONC. Nix already parses both
(`src/nix/lib/trivial.nix` converts JSONC via `json5`); YAML exists in the same Nix `formats` map but stays out of the
default list until Rust and Next.js parse it too, keeping the three toolchains in parity.

## Per-Toolchain Notes

- **Nix** reads the master from the flake tree, so only committed layers participate: a gitignored `config.local.toml`
  is invisible to flake evaluation and therefore to package builds and the dev shell alike. Parsing reuses
  `parseTOML`/`parseJSON` from `src/nix/lib/trivial.nix`; deep merge follows `lib.recursiveUpdate` semantics.
- **Rust** anchors repo-root detection on `.config/main.toml` in `configuration/build.rs` (today it requires
  `config.toml` + `flake.nix` + `database/schema.sql` together). At build time it embeds the merged committed layers, as
  it embeds `config.toml` today. The embedded identity (slug, env prefix) also lets a future installed binary find
  `$XDG_CONFIG_HOME/<slug>/main.toml` at runtime without a repository around it.
- **Next.js** `next.config.ts` locates the master by walking up, parses and merges the repo layers at build time, and
  injects derived values exactly as today (`APP_ENV_PREFIX` and friends). JSONC parsing is the only new dependency.
  Runtime routes keep using real environment variables.

The visible divergence is deliberate: locals and XDG layers affect Rust/Next development and runtime, while Nix and
package builds see committed layers only.

## Migration Path

1. Add `.config/main.toml` holding today's `[application]` identity plus a `sources` list whose only effective entry is
   the existing `../config.toml`. Behaviour is identical.
2. Teach each toolchain's loader to resolve the list (file entries first, folder expansion when wanted), verified
   against shared fixture trees and layer traces.
3. Optionally split the project config into modular files inside `.config/`; the root `config.toml` entry can then be
   dropped from the list.

## Open Questions

- Installed-runtime discovery beyond the compiled-in identity fallback (for example a derived `<prefix>_CONFIG` pointer
  variable) — only needed once the app ships outside a checkout.
- Whether folder expansion should honour per-folder ignore files (for example a stray `*.local.toml` inside `.config/`
  intended for one machine); the files-list `config.local.toml` entry covers the common case for now.
