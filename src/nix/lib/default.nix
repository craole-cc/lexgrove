{
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nix or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib,
  ...
}: let
  inherit (lib.attrsets) genAttrs intersectAttrs mapAttrs recursiveUpdate;
  inherit (lib.trivial) functionArgs;

  extended = lib // modules;

  extend = type: dependencies: let
    module = import ./${type}.nix;
    args =
      {
        inherit pkgs;
        lib = extended;
      }
      // genAttrs dependencies (name: modules.${name});
  in
    recursiveUpdate (lib.${type} or {}) (
      module (intersectAttrs (functionArgs module) args)
    );

  modules = mapAttrs extend {
    attrsets = [];
    debug = [];
    derivations = ["attrsets" "debug" "strings" "lists"];
    filesystem = [];
    lists = [];
    strings = ["filesystem"];
    trivial = ["filesystem"];
    types = [];
    versions = [];
  };
in
  extended
