{lib, ...}: let
  inherit (lib.lists) concatMap map;

  # Entry-file stems and extensions, highest precedence first. An entry file
  # is a stem × extension pair; precedence is by stem first, then extension
  # (so `main.yaml` beats `_.toml`, and `main.toml` beats `main.yaml`).
  names = ["main" "_" "mod" "index" "default"];
  extensions = ["toml" "jsonc" "json" "yaml"];
in {
  inherit extensions names;

  filenames = concatMap (name: map (ext: "${name}.${ext}") extensions) names;
}
