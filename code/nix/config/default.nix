{configFile, ...} @ args: let
  resolve = import ./resolve.nix args;
  raw = resolve configFile;

  resolvedPaths = import ./paths.nix (args // {stems = raw.paths;});

  paths = resolvedPaths // {stems = resolvedPaths.__meta.stems;};

  expand = import ./core.nix (args // {paths = paths.stems;});
  load = name:
    import ./${name}.nix {
      inherit expand;
      "${name}" = raw.${name};
    };
  application = load "application";
  toolchain = load "toolchain";

  # toolchain = import ./toolchain.nix {
  #   inherit expand;
  #   inherit (raw) toolchain;
  # };
  config =
    (expand raw)
    // {
      inherit application toolchain;
      inherit paths;
    };
  __meta = {
    parsed = config;
    resolved = {inherit config paths;};
  };
in
  config // {inherit __meta;}
