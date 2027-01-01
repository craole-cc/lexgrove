{pkgs}: {
  inherit (pkgs.stdenv.hostname) isLinux isDarwin;
}
