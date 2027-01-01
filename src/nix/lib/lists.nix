{
  lib,
  pkgs,
}: let
  inherit (lib.lists) optionals;
  inherit (pkgs.stdenv.hostPlatform) isDarwin isLinux;
  forDarwin = list: optionals isDarwin list;
  forLinux = list: optionals isLinux list;
in {inherit forDarwin forLinux;}
