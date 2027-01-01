{ lib, pkgs }:
let
  inherit (lib.attrsets) getAttrFromPath hasAttrByPath isAttrs;
  inherit (lib.lists) last toList;
  inherit (lib.meta) getExe';
  inherit (lib.strings) concatStringsSep;
  getPackage = name: set: let
    spec =
      if isAttrs name
      then name
      else {path = name;};
    path = toList spec.path;
  in
    if hasAttrByPath path set
    then getAttrFromPath path set
    else if spec.strict or false
    then throw "Package not found in supplied set: ${concatStringsSep "." path}"
    else getAttrFromPath path pkgs;

  getPackages = set: names:
    map (name: set.${name}) names;

  getCmd = args: let
    spec =
      if isAttrs args
      then args
      else {path = args;};
    path = toList (spec.path or (throw "getCmd requires a path"));
  in
    getExe'
    (getPackage spec (spec.set or {}))
    (spec.command or (last path));

in { inherit getCmd getPackage getPackages; }
