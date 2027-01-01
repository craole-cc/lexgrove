{
  __,
  config,
}: let
  inherit (__.attrsets) attrNames filterAttrs genAttrs intersectAttrs mapAttrs;
  inherit (__.filesystem) asPath;
  inherit (__.lists) filter;
  inherit (__.trivial) functionArgs pathExists;

  tools = {
    isEnabled = name: name == "default" || (config.toolchain.${name}.enable or true);

    # The Nix tool supplies the default flake outputs.
    discover = paths: let
      pathFor = name: asPath [paths.tools "${name}.nix"];
      names =
        filter
        (name: name != "default" && name != "nix" && pathExists (pathFor name))
        (attrNames (config.toolchain or {}));
    in
      {default = pathFor "nix";} // genAttrs names pathFor;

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
