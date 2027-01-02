{
  config,
  inputs,
  lix,
  packages ? {},
  paths,
  pkgs,
  projectRootFile ? paths.stems.config.flake,
  toolchain,
  treefmtConfigFile ? null,
  ...
}: let
  mod = "treefmt";
  inherit (inputs.${mod}.lib) evalModule;
  inherit (lix.attrsets) attrNames genAttrs mapAttrs optionalAttrs recursiveUpdate;
  inherit (lix.derivations) getCmd pkgsFrom;
  inherit (lix.lists) optionals;
  inherit (lix.trivial) importTOML runCommand writeShellScriptBin;
  inherit (paths) root;

  rust.enable = (config.toolchain.rust.enable or true) && config.toolchain.rust ? topcoat && (config.toolchain.rust.topcoat.enable or true);
  treefmt = {
    configFile =
      if treefmtConfigFile == null
      then paths.config.${mod}
      else treefmtConfigFile;
    config = importTOML treefmt.configFile;
    inputs = packages // optionalAttrs rust.enable {topcoat = toolchain.rust.formatters.topcoat;};
    formatters = removeAttrs treefmt.config.formatter (optionals (!rust.enable) ["topcoat"]);
  };

  result = let
    programs = {
      fmtnix = writeShellScriptBin "fmtnix" ''
        for file in "$@"; do
          ${resolved.records.statix.exe} fix "$file" || exit $?
        done
        exec ${resolved.records.alejandra.exe} "$@"
      '';

      fmtree = writeShellScriptBin "fmtree" ''
        #> Prevent risk of files getting skipped.
        exec ${getCmd {
          path = mod;
          set = programs;
        }} --no-cache "$@"
      '';

      ${mod} = wrapper;
    };

    binaries =
      mapAttrs
      (path: _:
        getCmd {
          inherit path;
          set = programs;
        })
      programs;

    resolved = pkgsFrom {
      inputs = {};
      pkgs = pkgs // treefmt.inputs // programs;
      sources = genAttrs (attrNames treefmt.formatters ++ ["statix" "alejandra"]) (_: null);
      required = true;
    };
    packages = (mapAttrs (_: record: record.package) resolved.records) // programs;
  in {
    inherit binaries packages programs;
    formatter = programs.fmtree;
    checks = {
      formatting = check root;
      biome = runCommand "biome-lint" {} ''
        cd ${root}
        ${getCmd {
          path = "biome";
          set = treefmt.inputs;
        }} lint --config-path=${paths.config.biome} .
        touch "$out"
      '';
      typos = runCommand "typos-check" {} ''
        cd ${root}
        ${getCmd {
          path = "typos";
          set = treefmt.inputs;
        }} --config ${paths.config.typos} .
        touch "$out"
      '';
    };
  };

  settings = let
    inherit (treefmt) config;
    formatter = let
      common =
        mapAttrs (name: tool:
          tool
          // {
            command = getCmd {
              path = name;
              set = treefmt.inputs // result.programs;
              inherit (tool) command;
            };
          })
        treefmt.formatters;
    in
      common;
  in
    config // {inherit formatter;};

  eval = evalModule pkgs {inherit projectRootFile settings;};
  inherit (eval.config.build) wrapper check;
in
  recursiveUpdate eval result
