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

  config = import ./config.nix args;
  paths = import ./paths.nix args;
  toolchain = import ./tools args;

  args = {
    inherit __ config configFile inputs lix paths pkgs self system toolchain;
    revision = self.shortRev or (self.rev or "unknown");
  };
in
  args
