{
  self ? null,
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nixpkgs or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib or (import <nixpkgs/lib>),
  configFile,
  ...
}: let
  __ = import ./lib {inherit system inputs pkgs lib config;};
  lix = __;
  inherit (__.attrsets) genAttrs;

  collectTool = name: __.attrsets.members.collect name toolchain;
  outputs =
    {
      devShells = toolchain.nix.devShells or {};
      formatter = toolchain.treefmt.formatter or pkgs.alejandra;
      lib = removeAttrs args ["self" "__"];
    }
    // genAttrs ["apps" "checks" "packages"] collectTool;

  config = import ./config.nix args;
  paths = import ./paths.nix args;
  toolchain = import ./tools args;

  args = {
    inherit __ config configFile inputs lix outputs paths pkgs self system toolchain;
    revision = self.shortRev or (self.dirtyShortRev or (self.rev or "unknown"));
  };
in
  args
