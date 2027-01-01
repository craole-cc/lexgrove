{
  __,
  config,
  pkgs,
  ...
}: let
  inherit (__.attrsets) optionalAttrs;
  inherit (__.lists) elemAt;
  inherit (__.versions) splitVersion getVersion;
  inherit (pkgs) python3;
  toolchain = config.toolchain.python;

  python = let
    version = toolchain.python.version or "3.15.3";
    parts = splitVersion version;
    major = elemAt parts 0;
    minor = elemAt parts 1;
    pkg = "python${major}${minor}";
  in {
    enable = toolchain.python.enable or true;
    inherit version;
    package = pkgs.${pkg} or (throw "Python package '${pkg}' not found in pkgs");
  };

  uv = let
    name = "topcoat";
    package = "topcoat-cli";
  in {
    enable = toolchain.uv.enable or true;
    package = pkgs.uv;
    version = getVersion {
      version = toolchain.uv.version or "1.44.2";
    };
  };
in {
  packages = optionalAttrs uv.enable {inherit uv;};

  contract = python3.withPackages (pythonPackages:
    with pythonPackages; [
      ruamel-yaml
      tiktoken
    ]);
}
