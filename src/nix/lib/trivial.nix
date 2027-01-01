{pkgs}: {
  inherit (pkgs) runCommand writeShellScriptBin writeTextFile;
  inherit (pkgs.stdenv) mkDerivation;
}
