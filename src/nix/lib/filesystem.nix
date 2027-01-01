{lib}: let
  inherit (lib.attrsets) mapAttrs isAttrs;
  inherit (lib.debug) withContext;
  inherit (lib.filesystem) isPath;
  inherit (lib.lists) filter flatten head toList;
  inherit (lib.strings) concatStringsSep hasPrefix hasSuffix isString match readFile removeSuffix trim;
  inherit (lib.trivial) pathExists;

  # Join path-like values with slashes, ignoring nulls.
  asPath = stems: let
    trimTrailing = value:
      if value != "" && hasSuffix "/" value
      then trimTrailing (removeSuffix "/" value)
      else value;
    parts = map (stem:
      if isPath stem
      then "${stem}"
      else toString stem) (
      filter
      (stem: stem != null && toString stem != "")
      (flatten (toList stems))
    );
    absolute = parts != [] && hasPrefix "/" (head parts);
    joined = concatStringsSep "/" (filter (part: part != "") (map trimTrailing parts));
  in
    if joined == "" && absolute
    then "/"
    else if absolute && !(hasPrefix "/" joined)
    then "/${joined}"
    else joined;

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

  mkPaths = {
    root,
    stems ? {},
  }: let
    groundPaths = mapAttrs (
      _: stem:
        if isAttrs stem
        then groundPaths stem
        else if stem == ""
        then root
        else asPath [root stem]
    );
  in
    groundPaths stems // {__meta = {inherit root stems;};};

  isValidPath = path: (path != null) && pathExists path;

  pathOf = input:
    if input == null || isPath input || isString input
    then input
    else asPath input;

  extensionOf = path:
    if isValidPath path
    then let
      matchResult = match ".*\\.([^.]+)$" (toString path);
    in
      if matchResult == null
      then null
      else head matchResult
    else null;

  resolveConfigFile = {
    path,
    format ? null,
    context ? "parsing configuration",
  }: let
    valid = isValidPath path;
    actual = extensionOf path;
    formatMatches = format == null || actual == format;
  in
    assert withContext {
      name = "config path";
      assertion = valid && actual != null && formatMatches;
      message =
        if !valid
        then "expected an existing config file path"
        else if actual == null
        then "expected a config file with an extension"
        else "expected a .${format} file";
      inherit context;
    }; {
      inherit path;
      format = actual;
    };
in {
  inherit asPath mkPaths extensionOf isValidPath readFile resolveConfigFile resolveVersion pathOf;
  mkPath = asPath;
  access = {inherit extensionOf;};
  predicates = {inherit isValidPath;};
  resolution = {inherit pathOf resolveConfigFile;};
}
