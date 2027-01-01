{ lib, pkgs }: {
  forLinux = list: lib.optionals pkgs.stdenv.hostPlatform.isLinux list;
}
