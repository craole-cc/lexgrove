{
  self ? null,
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nix or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib or (import <nixpkgs/lib>),
  root ? self.outPath or ../../.,
  ...
} @ passthru: let
  libraries = import ./lib {inherit config system inputs pkgs lib;};
  inherit (libraries) lix;
  inherit (lix.attrsets) genAttrs collectAttrs;

  # discovery =
  #   (import ./config/discover.nix args)
  #   (optionalAttrs (callingArgs ? configFile) {inherit (callingArgs) configFile;});
  # inherit (discovery) configFile;

  config = import ./config (passthru // {inherit lix root;});
  inherit (import ./tools args) toolchain;

  collectTool = name: collectAttrs name toolchain;

  outputs =
    {
      devShells = toolchain.nix.devShells or {};
      formatter = toolchain.treefmt.formatter or pkgs.alejandra;
      lib = removeAttrs args ["self" "__"];
    }
    // genAttrs ["apps" "checks" "packages"] collectTool;

  args =
    libraries
    // {
      inherit config inputs libraries outputs pkgs root self system toolchain;
      inherit (config) configFile paths;
      revision = self.shortRev or (self.dirtyShortRev or (self.rev or "unknown"));
    };
in
  args
