{
  self ? null,
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nix or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib or (import <nixpkgs/lib>),
  root ? self.outPath or ../../.,
  ...
} @ callingArgs: let
  lix = import ./lib {inherit config system inputs pkgs lib;};
  inherit (lix.attrsets) genAttrs collectAttrs optionalAttrs;

  discovery =
    (import ./config/discover.nix {
      lib = lix;
      inherit root;
    })
    (optionalAttrs (callingArgs ? configFile) {inherit (callingArgs) configFile;});
  inherit (discovery) configFile;

  config = import ./config args;
  inherit (import ./tools args) toolchain;

  collectTool = name: collectAttrs name toolchain;

  outputs =
    {
      devShells = toolchain.nix.devShells or {};
      formatter = toolchain.treefmt.formatter or pkgs.alejandra;
      lib = removeAttrs args ["self" "__"];
    }
    // genAttrs ["apps" "checks" "packages"] collectTool;

  args = {
    inherit config configFile root toolchain inputs outputs pkgs self system;
    inherit (config) paths;
    lib = lix;
    revision = self.shortRev or (self.dirtyShortRev or (self.rev or "unknown"));
  };
in
  args
