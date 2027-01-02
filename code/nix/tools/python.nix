{
  config,
  lib,
  pkgs,
  ...
}: let
  mod = "python";
  inherit (lib.attrsets) optionalAttrs;
  inherit (lib.derivations) pkgsFrom;
  inherit (lib.lists) elemAt;
  inherit (lib.versions) splitVersion;

  toolchain = config.toolchain.${mod};
  python = {
    config = toolchain.python or {};
    name =
      if python.config ? version
      then let
        parts = splitVersion python.config.version;
      in "python${elemAt parts 0}${elemAt parts 1}"
      else "python3";
    package = requireVersion "Python" python.config resolved.records.python.package;
    contract = python.package.withPackages (pythonPackages:
      with pythonPackages; [
        ruamel-yaml
        tiktoken
      ]);
  };
  uv = {
    config = toolchain.uv or {};
    package = requireVersion "uv" uv.config resolved.records.uv.package;
  };

  resolved = pkgsFrom {
    inherit pkgs;
    inputs = {};
    required = true;
    sources = {
      python.target = python.name;
      uv = null;
    };
  };

  requireVersion = name: settings: package:
    if !(settings ? version) || package.version == settings.version
    then package
    else throw "Expected ${name} ${settings.version}, got ${package.version}";
in {
  packages =
    optionalAttrs (python.config.enable or true) {${mod} = python.package;}
    // optionalAttrs (uv.config.enable or true) {uv = uv.package;};

  inherit (python) contract;
}
