{
  pkgs ? lib.pkgs,
  lib,
}: let
  inherit (pkgs) python3;
  uvVersion = lib.projectConfig.toolchain.python.uv.version;
  uv =
    if pkgs.uv.version == uvVersion
    then pkgs.uv
    else throw "Expected uv ${uvVersion}, got ${pkgs.uv.version}";
in {
  packages = lib.attrsets.optionalAttrs (lib.projectConfig.toolchain.python.uv.enable or true) {inherit uv;};

  contract = python3.withPackages (pythonPackages:
    with pythonPackages; [
      ruamel-yaml
      tiktoken
    ]);
}
