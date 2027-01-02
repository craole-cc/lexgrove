{
  lib,
  config,
  paths,
  ...
} @ args: let
  inherit (lib.attrsets) attrNames filterAttrs genAttrs intersectAttrs mapAttrs;
  inherit (lib.filesystem) asPath;
  inherit (lib.lists) filter;
  inherit (lib.trivial) functionArgs pathExists;
  pathFor = name: asPath [paths.code.nix.tools "${name}.nix"];
  names = filter (name: pathExists (pathFor name)) (attrNames config.toolchain);
  modules = filterAttrs (name: _: config.toolchain.${name}.enable or true) (genAttrs names pathFor);
  toolchain =
    mapAttrs (_: path: let
      module = import path;
    in
      module (intersectAttrs (functionArgs module) (args // {inherit toolchain;})))
    modules;
in {inherit toolchain;}
