{
  lix,
  config,
  paths,
  ...
} @ passthru: let
  inherit (lix.attrsets) attrNames filterAttrs genAttrs intersectAttrs mapAttrs;
  inherit (lix.filesystem) asPath;
  inherit (lix.lists) filter;
  inherit (lix.trivial) functionArgs pathExists;
  args = passthru // {inherit toolchain;};

  pathFor = name: asPath [paths.code.nix.tools "${name}.nix"];

  names =
    filter
    (name: pathExists (pathFor name))
    (attrNames config.toolchain);

  modules =
    filterAttrs
    (name: _: config.toolchain.${name}.enable or true)
    (genAttrs names pathFor);

  toolchain =
    mapAttrs
    (
      _: path: let
        module = import path;
      in
        module (intersectAttrs (functionArgs module) args)
    )
    modules;
in
  toolchain
