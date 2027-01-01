{
  __,
  config,
  pkgs,
  ...
}: let
  inherit (__.attrsets) optionalAttrs;
  inherit (__.derivations) pkgsFrom;
  inherit (__.lists) elemAt;
  inherit (__.versions) splitVersion;

  toolchain = config.toolchain.python;
  pythonConfig = toolchain.python or {};
  uvConfig = toolchain.uv or {};
  pythonName =
    if pythonConfig ? version
    then let
      parts = splitVersion pythonConfig.version;
    in "python${elemAt parts 0}${elemAt parts 1}"
    else "python3";
  resolved = pkgsFrom {
    inherit pkgs;
    inputs = {};
    required = true;
    sources = {
      python.target = pythonName;
      uv = null;
    };
  };
  requireVersion = name: settings: package:
    if !(settings ? version) || package.version == settings.version
    then package
    else throw "Expected ${name} ${settings.version}, got ${package.version}";
  python = requireVersion "Python" pythonConfig resolved.records.python.package;
  uv = requireVersion "uv" uvConfig resolved.records.uv.package;
in {
  packages =
    optionalAttrs (pythonConfig.enable or true) {inherit python;}
    // optionalAttrs (uvConfig.enable or true) {inherit uv;};

  contract = python.withPackages (pythonPackages:
    with pythonPackages; [
      ruamel-yaml
      tiktoken
    ]);
}
