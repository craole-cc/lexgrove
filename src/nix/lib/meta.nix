{
  lib,
  config,
}: let
  inherit (lib.attrsets) attrNames filterAttrs genAttrs intersectAttrs mapAttrs;
  inherit (lib.filesystem) asPath;
  inherit (lib.lists) filter;
  inherit (lib.trivial) functionArgs pathExists;

  tools = {
    isEnabled = name: name == "default" || (config.toolchain.${name}.enable or true);

    # The default shell lives in shell.nix, every other tool in tools/<name>.nix.
    discover = paths: let
      pathFor = name: asPath [paths.tools "${name}.nix"];
      names =
        filter
        (name: name != "default" && pathExists (pathFor name))
        (attrNames (config.toolchain or {}));
    in
      {default = paths.shell;} // genAttrs names pathFor;

    make = {paths, ...} @ args: let
      toolchain =
        mapAttrs (name: path: let
          module = import path;
          available = args // {inherit toolchain;};
        in
          module (intersectAttrs (functionArgs module) available))
        (filterAttrs (name: _: tools.isEnabled name)
          (tools.discover paths.code.nix));
    in
      toolchain;
  };
in {inherit tools;}
