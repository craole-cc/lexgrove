{
  system ? builtins.currentSystem,
  inputs ? {},
  pkgs ? import (inputs.nixpkgs or <nixpkgs>) {inherit system;},
  lib ? pkgs.lib,
  config ? {},
  ...
}: let
  inherit (lib.attrsets) genAttrs intersectAttrs mapAttrs recursiveUpdate;
  inherit (lib.trivial) functionArgs;

  extend = type: dependencies: let
    module = import ./${type}.nix;
    args =
      {inherit lib pkgs config;}
      // genAttrs dependencies (name: modules.${name});
  in
    recursiveUpdate (lib.${type} or {}) (
      module (intersectAttrs (functionArgs module) args)
    );

  modules = mapAttrs extend {
    attrsets = ["filesystem"];
    derivations = [];
    filesystem = [];
    lists = [];
    meta = ["filesystem"];
    strings = ["filesystem"];
    trivial = [];
    types = [];
    versions = [];
  };
in
  lib // modules
