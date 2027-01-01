{
  configFile ? self + "/.treefmt.toml",
  lib,
  packages ? {},
  pkgs,
  projectRootFile ? "flake.nix",
  source,
  toolkit,
  self ? ../../.,
  ...
}: let
  inherit (lib.attrsets) isEnabledToolkit mapAttrs optionalAttrs recursiveUpdate;
  inherit (lib.derivations) getPackage;
  inherit (lib.lists) optionals;
  inherit (lib.meta) getCmd;
  inherit (lib.trivial) importTOML runCommand writeShellScriptBin;
  inherit (source.lib) evalModule;

  rustEnabled = isEnabledToolkit "rust" && (lib.projectConfig.toolchain.rust.topcoat.enable or true);
  formatterInputs = packages // optionalAttrs rustEnabled {topcoat = toolkit.rust.formatter;};
  fileConfig = importTOML configFile;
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
      formatting = check self;
      biome = runCommand "biome-lint" {} ''
        cd ${self}
        ${getCmd {
          path = "biome";
          set = formatterInputs;
        }} lint .
        touch "$out"
      '';
      typos = runCommand "typos-check" {} ''
        cd ${self}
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
