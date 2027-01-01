{lib}: let
  inherit (builtins) isPath;
  inherit (lib.lists) filter flatten head toList;
  inherit (lib.strings) concatStringsSep hasPrefix hasSuffix readFile removeSuffix trim;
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

in {inherit asPath readFile resolveVersion;}
