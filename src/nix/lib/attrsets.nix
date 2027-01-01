{
  lib,
  config,
}: let
  inherit (lib.attrsets) attrNames filterAttrs foldlAttrs genAttrs intersectAttrs mapAttrs;
  inherit (lib.lists) filter;
  inherit (lib.trivial) functionArgs pathExists;
  # Merge one optional attribute set from each member; later names win.
  collectAttrs = field: members:
    foldlAttrs (result: _: member: result // (member.${field} or {})) {} members;

  isEnabledToolchain = name: name == "default" || (config.toolchain.${name}.enable or true);

  # default.nix is this entry point, so the default toolkit lives in shell.nix.
  discoverTools = directory: let
    pathFor = name: directory + "/${name}.nix";
    names =
      filter
      (name: name != "default" && pathExists (pathFor name))
      (attrNames (config.toolchain or {}));
  in
    {default = pathFor "shell";} // genAttrs names pathFor;

  mkToolchain = {paths, ...} @ args: let
    toolchain =
      mapAttrs
      (
        name: path: let
          module = import path;
          available = args // {inherit toolchain;};
        in
          module (intersectAttrs (functionArgs module) available)
      )
      (
        filterAttrs
        (name: _: isEnabledToolchain name)
        (discoverTools paths.nix)
      );
  in
    toolchain;
in {
  inherit collectAttrs discoverTools isEnabledToolchain mkToolchain;
  isEnabledToolkit = isEnabledToolchain;
}
