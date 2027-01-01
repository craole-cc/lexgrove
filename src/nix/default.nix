{
  self ? null,
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nixpkgs or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib or (import <nixpkgs/lib>),
  configFile,
  ...
}: let
  config = import ./config.nix {inherit lix configFile;};
  lix = import ./lib {inherit system inputs pkgs lib config;};
  paths = import ./paths.nix {inherit config lix self;};
  toolchain = import ./tools args;

  args = {
    inherit config configFile inputs lix paths pkgs toolchain system;
    revision = self.shortRev or (self.rev or "unknown");
  };

in
  args
