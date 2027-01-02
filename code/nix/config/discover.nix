{
  lix,
  root,
  configBase ? root + "/configuration",
  ...
}: let
  inherit (lix.config.entries) extensions names;
  inherit (lix.lists) concatMap filter findFirst head last;
  inherit (lix.strings) hasPrefix isPath unsafeDiscardStringContext;
  inherit (lix.trivial) pathExists;

  # `root` may be a path or an absolute string (for example `self.outPath`,
  # a context-carrying string); always produce a path so downstream
  # directory walks stay path-typed. Discarding the string context is what
  # allows appending it to `/` (path literals never carry this problem).
  mkConfigPath = name: ext: let
    stem = "/${configBase}/${name}.${ext}";
  in
    if isPath root
    then root + stem
    else if hasPrefix "/" root
    then /. + "${unsafeDiscardStringContext root}${stem}"
    else root + stem;

  candidates = concatMap (name: map (mkConfigPath name) extensions) names;
  fallback = mkConfigPath (last names) (head extensions);
  discovered = findFirst pathExists fallback candidates;
in
  {
    configFile ? discovered,
    ...
  }: {
    inherit configFile configBase;
    __meta = {
      inherit candidates discovered extensions fallback names;
      available = filter pathExists candidates;
      selected = configFile;
      exists = pathExists configFile;
      overridden = configFile != discovered;
    };
  }
