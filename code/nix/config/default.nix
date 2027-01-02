{lix, ...} @ passthru: let
  inherit (lix.attrsets) genAttrs recursiveUpdate;

  args =
    passthru
    // {
      lix = recursiveUpdate lix {
        config = {inherit discovery entries expand resolve resolvePaths;};
      };
    };

  discovery = import ./discover.nix args;
  entries = import ./entry.nix args;
  expand = import ./expand.nix (args // {inherit (derived.paths) stems;});
  resolvePaths = import ./paths.nix (args // {inherit (defined) paths;});
  resolve = import ./resolve.nix args;

  defined = resolve discovery.configFile;
  derived =
    {
      paths = let
        resolved = resolvePaths defined.paths;
      in
        resolved // {inherit (resolved.__meta) stems;};
    }
    // genAttrs ["application" "toolchain"] (name: expand defined.${name});

  resolved = expand defined // derived;
in
  resolved
  // {
    __meta = {
      inherit defined;
      derived = resolved;
      passthru = args;
    };
  }
