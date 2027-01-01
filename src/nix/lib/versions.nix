{ lib, pkgs }:
let
  inherit (lib.attrsets) attrByPath isDerivation;
  inherit (lib.lists) isList length optionals take;
  inherit (lib.strings) concatStringsSep isString;
  inherit (lib.versions) splitVersion;
  concat = concatStringsSep;
  getVersion = {
    name,
    package,
    version,
    ...
  }: let
    resolved =
      if package == null
      then null
      else if isDerivation package
      then package
      else if isString package
      then pkgs.${package} or (throw "${name}: package '${package}' not found in pkgs")
      else if isList package
      then
        attrByPath package
        (throw "${name}: package path '${concat "." package}' not found in pkgs")
        pkgs
      else throw "${name}: expected a derivation, package name, attribute path, or null";

    actual =
      if resolved != null
      then resolved.version or (throw "${name}: resolved package has no version")
      else null;

    parts = {
      expected = splitVersion version;
      actual = optionals (actual != null) (splitVersion actual);
    };
  in
    if resolved == null
    then null
    else if take (length parts.expected) parts.actual == parts.expected
    then resolved
    else throw "Expected ${name} version ${version}, got ${actual}";

in { inherit getVersion; }
