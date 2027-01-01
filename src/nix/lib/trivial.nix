{
  lib,
  pkgs,
  ...
}: let
  inherit (pkgs.lib.trivial) importJSON importTOML;
  inherit (lib.filesystem) pathOf resolveConfigFile;
  inherit (lib.strings) escapeShellArg hasSuffix;

  importJSON' = path:
    if hasSuffix ".jsonc" (toString path)
    then
      importJSON (pkgs.runCommand "jsonc-to-json" {nativeBuildInputs = [(pkgs.python3.withPackages (packages: [packages.json5]))];} ''
        python -c 'import json, json5, sys; json.dump(json5.load(open(sys.argv[1])), sys.stdout)' ${escapeShellArg "${path}"} > "$out"
      '')
    else importJSON path;

  importYAML = path:
    importJSON (pkgs.runCommand "yaml-to-json" {nativeBuildInputs = [pkgs.yq-go];} ''
      yq -p yaml -o json '.' ${escapeShellArg "${path}"} > "$out"
    '');

  formats = {
    json = importJSON;
    jsonc = importJSON';
    toml = importTOML;
    yaml = importYAML;
    yml = importYAML;
  };

  mkConfigParser = {
    format,
    context,
    read,
  }: input: let
    path = pathOf input;
    checked = resolveConfigFile {inherit path format context;};
  in
    read checked.path;

  parseJSON = mkConfigParser {
    format = "json";
    context = "parsing JSON";
    read = importJSON';
  };

  parseTOML = mkConfigParser {
    format = "toml";
    context = "parsing TOML";
    read = importTOML;
  };
in {
  inherit (pkgs) runCommand runtimeShell writeShellScriptBin writeTextFile;
  inherit (pkgs.stdenv) mkDerivation;
  inherit importJSON importYAML parseJSON parseTOML;

  parsers = {inherit parseJSON parseTOML;};
  importers = {inherit formats importJSON importJSON' importTOML importYAML;};
}
