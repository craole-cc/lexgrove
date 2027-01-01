{
  pkgs,
  lib ? pkgs.lib or (import <nixpkgs/lib>),
  configFile ? ../../.app.toml,
  ...
}: let
  # inherit (builtins) functionArgs;
  inherit (lib.attrsets) attrNames filterAttrs foldlAttrs genAttrs getAttrFromPath hasAttrByPath intersectAttrs isAttrs mapAttrs recursiveUpdate;
  inherit (lib.lists) filter flatten head last optionals toList;
  inherit (lib.meta) getExe getExe';
  inherit (lib.strings) concatStringsSep escapeShellArg hasPrefix hasSuffix readFile removeSuffix trim;
  inherit (lib.trivial) functionArgs importTOML pathExists;
  inherit (pkgs.stdenv.hostPlatform) isLinux;

  settings = importTOML configFile;
  # inherit (settings) toolchain;

  linuxList = list: optionals isLinux list;

  toJSON = (pkgs.formats.json {}).generate;

  print = rec {
    gum = args: "CLICOLOR_FORCE=1 ${getExe pkgs.gum} ${args}";
    style = flags: text: ''"$(${gum "style ${flags} ${escapeShellArg text}"})"'';
    faint = flags: style "--foreground 244 ${flags}";
    bold = flags: style "--bold --foreground ${flags}";
    h1 = bold ''16 --background 212 --padding "0 1"'';
    h2 = bold "75 --underline";
    box = items: gum ''style --border rounded --border-foreground 212 --padding "0 2" ${concatStringsSep " " items}'';
  };

  /**
  Merge one optional attribute set from each named member of a collection.
  Members without that attribute contribute nothing. Later member names in
  attribute order replace earlier values when an output name is duplicated.

  # Example

  > collectAttrs "checks" { a.checks.one = 1; b.checks.two = 2; c = {}; }
  > { one = 1; two = 2; }
  */
  collectAttrs = field: members:
    foldlAttrs (result: _: member: result // (member.${field} or {})) {} members;

  isEnabledToolchain = name: name == "default" || (settings.toolchain.${name}.enable or true);

  # A toolkit is a named configuration entry with a matching Nix file.
  # Other files in the directory, such as this library, are not toolkits.
  discoverTools = directory: let
    pathFor = name: directory + "/${name}.nix";
    names =
      filter
      (name: name != "default" && pathExists (pathFor name))
      (attrNames (settings.toolchain or {}));
  in
    {default = pathFor "default";} // genAttrs names pathFor;

  mkToolchain = {
    src,
    overrides ? {},
    ...
  } @ args: let
    toolchain =
      mapAttrs (
        name: path: let
          module = import path;
          available = args // {inherit toolchain;} // (overrides.${name} or {});
        in
          module (intersectAttrs (functionArgs module) available)
      )
      (
        filterAttrs
        (name: _: isEnabledToolchain name)
        (discoverTools src)
      );
  in
    toolchain;

  mkToolkits = args: definitions: let
    toolkit =
      mapAttrs (name: path: let
        module = import path;
        available = args // {inherit toolkit;} // (args.overrides.${name} or {});
      in
        module (intersectAttrs (functionArgs module) available))
      (filterAttrs (name: _: isEnabledToolchain name) definitions);
  in
    toolkit;

  /**
  Joins path-like values into a slash-separated string.

  # Inputs

  - `stems`
    : A path-like value or list of path-like values; null values are ignored.

  # Examples

  > asPath [ "/workspace/" null "project/" ]
  > "/workspace/project"

  > asPath "/"
  > "/"
  */
  asPath = stems: let
    trimTrailing = value:
      if value != "" && hasSuffix "/" value
      then trimTrailing (removeSuffix "/" value)
      else value;
    parts = map toString (
      filter
      (stem: stem != null && toString stem != "")
      (flatten (toList stems))
    );
    absolute = parts != [] && hasPrefix "/" (head parts);
    joined = concatStringsSep "/" (
      filter (part: part != "") (map trimTrailing parts)
    );
  in
    if joined == "" && absolute
    then "/"
    else if absolute && !(hasPrefix "/" joined)
    then "/${joined}"
    else joined;

  /**
  Looks up a list of package names in a package set.

  # Inputs

  - `set`
    : The package set to search.

  - `names`
    : List of package attribute name strings.

  # Examples

  > getPackages pkgs [ "pkg-config" "zlib" ]
  */
  getPackages = set: names:
    map (name: set.${name}) names;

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
    then
      throw "Package not found in supplied set: ${
        concatStringsSep "." path
      }"
    else getAttrFromPath path pkgs;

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

  resolveVersion = explicit: file: fallback:
    if explicit != null
    then explicit
    else let
      value =
        if pathExists file
        then trim (readFile file)
        else "";
    in
      if value == ""
      then fallback
      else value;
in
  recursiveUpdate lib {
    inherit pkgs collectAttrs linuxList asPath getPackages settings resolveVersion;
    attrsets = {inherit collectAttrs discoverTools fromTOML isEnabledToolchain mkToolchain;};
    derivations = {inherit getCmd getPackage getPackages;};
    filesystem = {inherit asPath readFile;};
    lists = {forLinux = linuxList;};
    meta = {inherit getCmd getPackage getPackages;};
    strings = {inherit asPath print resolveVersion toJSON;};
    trivial = {inherit (pkgs) runCommand writeShellScriptBin writeTextFile;};
  }
