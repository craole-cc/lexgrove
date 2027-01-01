{
  treefmtConfigFile ? ../../../.treefmt.toml,
  config,
  __,
  packages ? {},
  pkgs,
  projectRootFile ? "flake.nix",
  inputs,
  toolchain,
  ...
}: let
  inherit (__.attrsets) mapAttrs optionalAttrs recursiveUpdate;
  inherit (__.derivations) getCmd getPackage;
  inherit (__.lists) optionals;
  inherit (__.trivial) importTOML runCommand writeShellScriptBin;
  inherit (inputs.treefmt.lib) evalModule;

  rustEnabled = (config.toolchain.rust.enable or true) && config.toolchain.rust ? topcoat && (config.toolchain.rust.topcoat.enable or true);
  formatterInputs = packages // optionalAttrs rustEnabled {topcoat = toolchain.rust.formatters.topcoat;};
  fileConfig = importTOML treefmtConfigFile;
  formatters = removeAttrs fileConfig.formatter (optionals (!rustEnabled) ["topcoat"]);

  result = let
    programs = {
      fmtnix = writeShellScriptBin "fmtnix" ''
        for file in "$@"; do
          ${getCmd "statix"} fix "$file" || exit $?
        done
        exec ${getCmd "alejandra"} "$@"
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

    packages =
      (mapAttrs (name: _: getPackage [name] (formatterInputs // programs)) formatters)
      // programs;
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
        }} lint .
        touch "$out"
      '';
      typos = runCommand "typos-check" {} ''
        cd ${../../../.}
        ${getCmd {
          path = "typos";
          set = formatterInputs;
        }} .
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
