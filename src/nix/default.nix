{
  self ? null,
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nix or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib or (import <nixpkgs/lib>),
  root ? self.outPath or ../../.,
  configFile ?
    if builtins.pathExists (root + "/.config/main.toml")
    then root + "/.config/main.toml"
    else if builtins.pathExists (root + "/.config/_.toml")
    then root + "/.config/_.toml"
    else if builtins.pathExists (root + "/.config/mod.toml")
    then root + "/.config/mod.toml"
    else if builtins.pathExists (root + "/.config/index.toml")
    then root + "/.config/index.toml"
    else root + "/.config/default.toml",
  ...
}: let
  lix = import ./lib {inherit config system inputs pkgs lib;};
  inherit (lix.attrsets) genAttrs collectAttrs;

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
