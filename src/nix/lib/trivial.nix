{pkgs}: {
  inherit (pkgs) runCommand runtimeShell writeShellScriptBin writeTextFile;
  inherit (pkgs.stdenv) mkDerivation;
}
