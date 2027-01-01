{
  lib,
  pkgs,
}: {
  inherit (lib.attrs) isAttrs isDerivation;
  inherit (lib.filesystem) isPath;
  inherit (lib.lists) isList;
  inherit (lib.options) isOption;
  inherit (lib.strings) isString isConvertibleWithToString isStringLike isStorePath isValidPosixName;
  inherit (lib.trivial) isBool isFunction isInt isFloat isInOldestRelease;
  inherit (lib.types) isOptionType isType;
  inherit (pkgs.stdenv.hostname) isLinux isDarwin;
}
