{
  lib,
  root,
  ...
}: let
  inherit
    (lib.lists)
    concatMap
    filter
    findFirst
    head
    last
    map
    ;
  inherit (lib.strings) hasPrefix;
  inherit (lib.trivial) pathExists;
  inherit (import ./entry.nix {inherit lib;}) extensions names;

  # `root` may be a path or an absolute string (for example `self.outPath`,
  # a context-carrying string); always produce a path so downstream
  # directory walks stay path-typed. Discarding the string context is what
  # allows appending it to `/` (path literals never carry this problem).
  mkConfigPath = name: ext: let
    rel = "/configuration/${name}.${ext}";
  in
    if builtins.isPath root
    then root + rel
    else if hasPrefix "/" root
    then /. + "${builtins.unsafeDiscardStringContext root}${rel}"
    else root + rel;

  candidates = concatMap (name: map (mkConfigPath name) extensions) names;

  fallback = mkConfigPath (last names) (head extensions);

  discovered = findFirst pathExists fallback candidates;
in
  {
    configFile ? discovered,
    ...
  }: let
    __meta = {
      inherit
        names
        extensions
        candidates
        fallback
        discovered
        ;

      available = filter pathExists candidates;

      selected = configFile;

      exists = pathExists configFile;

      overridden = configFile != discovered;
    };
  in {inherit configFile __meta;}
