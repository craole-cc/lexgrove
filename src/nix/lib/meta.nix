{
  __,
  config,
}: let
  inherit (__.attrsets) attrNames filterAttrs genAttrs intersectAttrs mapAttrs;
  inherit (__.filesystem) asPath;
  inherit (__.lists) filter;
  inherit (__.trivial) functionArgs pathExists;

  tools = {
    isEnabled = name: config.toolchain.${name}.enable or true;

    discover = paths: let
      pathFor = name: asPath [paths.tools "${name}.nix"];
      names =
        filter
        (name: pathExists (pathFor name))
        (attrNames (config.toolchain or {}));
    in
      genAttrs names pathFor;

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
