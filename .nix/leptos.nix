{
  lib,
  pkgs,
}: let
  inherit (lib.attrsets) filterAttrs mapAttrs;
  tools = lib.projectConfig.toolchain.rust.leptos;
  enabled = filterAttrs (name: tool: name != "enable" && (tool.enable or true)) tools;
in {
  packages =
    mapAttrs (name: tool: let
      package = pkgs.${name};
    in
      if package.version == tool.version
      then package
      else throw "Expected ${name} ${tool.version}, got ${package.version}")
    enabled;
}
