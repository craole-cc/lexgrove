{
  lix,
  root,
  configBase ? root + "/configuration",
  ...
}: let
  inherit (lix.config.entries) extensions names;
  inherit (lix.filesystem) asPath;
  inherit (lix.lists) concatMap filter findFirst head last;
  inherit (lix.trivial) pathExists;

  mkConfigPath = name: ext: asPath [(toString configBase) "${name}.${ext}"];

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
