{
  lix,
  pkgs,
}: {
  inherit (lix.attrs) isAttrs isDerivation;
  inherit (lix.filesystem) isPath;
  inherit (lix.lists) isList;
  inherit (lix.options) isOption;
  inherit (lix.strings) isString isConvertibleWithToString isStringLike isStorePath isValidPosixName;
  inherit (lix.trivial) isBool isFunction isInt isFloat isInOldestRelease;
  inherit (lix.types) isOptionType isType;
  inherit (pkgs.stdenv.hostname) isLinux isDarwin;
}
