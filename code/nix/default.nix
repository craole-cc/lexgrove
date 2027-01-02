{
  self ? inputs.self or null,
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

  config = import ./config (passthru // {inherit lix root;});
  toolchain = import ./tools args;

  collectTool = name: collectAttrs name toolchain;

  outputs =
    {
      devShells = toolchain.nix.devShells or {};
      formatter = toolchain.treefmt.formatter or pkgs.alejandra;
      lib = removeAttrs args ["self"];
    }
    // genAttrs ["apps" "checks" "packages"] collectTool;

  args =
    libraries
    // {
      inherit (config.__meta.passthru) lix;
      inherit (config) configFile paths;
      inherit config inputs libraries outputs pkgs root self system toolchain;
      revision = self.shortRev or (self.dirtyShortRev or (self.rev or "unknown"));
    };
in
  args
