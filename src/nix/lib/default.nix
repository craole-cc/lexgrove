{
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nixpkgs or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib,
  config ? {},
  ...
}: let
  inherit (lib.attrsets) genAttrs mapAttrs recursiveUpdate;

  extend = type: dependencies:
    let
      module = import ./${type}.nix;
      args = {inherit lib pkgs config;} // genAttrs dependencies (name: modules.${name});
    in
      recursiveUpdate (lib.${type} or {}) (module (builtins.intersectAttrs (builtins.functionArgs module) args));

  modules = mapAttrs extend {
    attrsets = [];
    derivations = [];
    filesystem = [];
    lists = [];
    meta = ["derivations" "versions"];
    strings = ["filesystem"];
    trivial = [];
    versions = [];
  };
in
  lib // modules
