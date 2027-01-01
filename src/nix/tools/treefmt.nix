{
  treefmtConfigFile ? paths.root + "/${config.paths.config.treefmt}",
  config,
  __,
  paths,
  packages ? {},
  pkgs,
  projectRootFile ? config.paths.config.flake,
  inputs,
  toolchain,
  ...
}: let
  inherit (__.attrsets) attrNames genAttrs mapAttrs optionalAttrs recursiveUpdate;
  inherit (__.derivations) getCmd pkgsFrom;
  inherit (__.lists) optionals;
  inherit (__.trivial) importTOML runCommand writeShellScriptBin;
  inherit (inputs.treefmt.lib) evalModule;

  rust.enable = (config.toolchain.rust.enable or true) && config.toolchain.rust ? topcoat && (config.toolchain.rust.topcoat.enable or true);
  formatterInputs = packages // optionalAttrs rust.enable {topcoat = toolchain.rust.formatters.topcoat;};
  fileConfig = importTOML treefmtConfigFile;
  formatters = removeAttrs fileConfig.formatter (optionals (!rust.enable) ["topcoat"]);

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
          path = "treefmt";
          set = programs;
        }} --no-cache "$@"
      '';

      treefmt = wrapper;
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
      pkgs = pkgs // formatterInputs // programs;
      sources = genAttrs (attrNames formatters ++ ["statix" "alejandra"]) (_: null);
      required = true;
    };
    packages = (mapAttrs (_: record: record.package) resolved.records) // programs;
  in {
    inherit binaries packages programs;
    formatter = programs.fmtree;
    checks = {
      formatting = check ../../../.;
      biome = runCommand "biome-lint" {} ''
        cd ${../../../.}
        ${getCmd {
          path = "biome";
          set = formatterInputs;
        }} lint --config-path=${paths.root}/${config.paths.config.biome} .
        touch "$out"
      '';
      typos = runCommand "typos-check" {} ''
        cd ${../../../.}
        ${getCmd {
          path = "typos";
          set = formatterInputs;
        }} --config ${paths.root}/${config.paths.config.typos} .
        touch "$out"
      '';
    };
  };

  settings = let
    config = fileConfig;
    formatter = let
      common =
        mapAttrs (name: tool:
          tool
          // {
            command = getCmd {
              path = name;
              set = formatterInputs // result.programs;
              inherit (tool) command;
            };
          })
        formatters;
    in
      common;
  in
    config // {inherit formatter;};

  eval = evalModule pkgs {inherit projectRootFile settings;};
  inherit (eval.config.build) wrapper check;
in
  recursiveUpdate eval result
