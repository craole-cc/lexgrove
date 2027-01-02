{lib, ...}: let
  inherit (lib.attrsets) recursiveUpdate removeAttrs;
  inherit (lib.filesystem) extensionOf;
  inherit (lib.strings) hasPrefix removeSuffix splitString;
  inherit (lib.trivial.importers) formats;

  # Per-directory entry-point filenames, highest precedence first. The first
  # one present in a folder is that folder's entry: it merges at the folder's
  # key path. Other entry-named files are ordinary stem layers.
  entryNames = ["main.toml" "_.toml" "mod.toml" "index.toml" "default.toml"];

  parseFile = path: let
    format = extensionOf path;
    parser = formats.${format} or (throw "Unsupported configuration format: ${toString format}");
  in
    parser path;

  supported = path: builtins.hasAttr (extensionOf path) formats;

  isDirectory = p: let
    parent = builtins.dirOf (toString p);
    name = builtins.baseNameOf (toString p);
    entries = builtins.readDir parent;
  in
    entries ? ${name} && entries.${name} == "directory";

  wrapParts = parts: value:
    if parts == []
    then value
    else {${builtins.head parts} = wrapParts (builtins.tail parts) value;};

  stemOf = file: removeSuffix ".${extensionOf file}" (builtins.baseNameOf (toString file));

  popLast = list: builtins.genList (i: builtins.elemAt list i) (builtins.length list - 1);

  # Lexically normalise a relative entry path; null if it escapes its folder.
  normalizeRelative = item: let
    step = acc: seg:
      if seg == "" || seg == "."
      then acc
      else if seg == ".."
      then
        if acc == []
        then null
        else popLast acc
      else acc ++ [seg];
    result = builtins.foldl' (acc: seg:
      if acc == null
      then null
      else step acc seg) [] (splitString "/" item);
  in
    result;

  # Expand one folder into wrapped layers. The folder's entry file (first by
  # entryNames precedence) contributes the folder's own scalars at the
  # folder's key path; if it declares `sources`, that list (highest first,
  # relative entries inside the folder) governs inclusion and order.
  expandDir = masterFile: dir: prefix: let
    entries = builtins.readDir dir;
    names = builtins.attrNames entries;
    presentEntries = builtins.filter (name: entries ? ${name} && entries.${name} == "regular") entryNames;
    entryName =
      if presentEntries == []
      then null
      else builtins.head presentEntries;
    entryPath =
      if entryName == null
      then null
      else dir + "/${entryName}";
    isMasterEntry = entryPath != null && toString entryPath == toString masterFile;
    entryContent =
      if entryPath == null || isMasterEntry
      then null
      else parseFile entryPath;
    ownSources =
      if entryContent != null && entryContent ? sources && builtins.isList entryContent.sources
      then builtins.filter builtins.isString entryContent.sources
      else null;
    entryData =
      if ownSources != null
      then removeAttrs entryContent ["sources"]
      else entryContent;
    entryLayers =
      if entryContent == null
      then []
      else [(wrapParts prefix entryData)];
    expandListed = item: let
      relParts = normalizeRelative item;
      target = builtins.foldl' (acc: seg: acc + "/${seg}") dir (
        if relParts == null
        then []
        else relParts
      );
    in
      if builtins.match ".*[{].*" item != null
      then []
      else if relParts == null || relParts == []
      then []
      else if !(builtins.pathExists target)
      then []
      else if isDirectory target
      then expandDir masterFile target (prefix ++ relParts)
      else if supported target && toString target != toString masterFile && (entryPath == null || toString target != toString entryPath)
      then [(wrapParts prefix (parseFile target))]
      else [];
    expandChild = name: let
      p = dir + "/${name}";
      kind = entries.${name};
    in
      if kind == "directory"
      then expandDir masterFile p (prefix ++ [name])
      else if kind == "regular" && supported p
      then
        if entryPath != null && toString p == toString entryPath
        then []
        else [(wrapParts (prefix ++ [(stemOf p)]) (parseFile p))]
      else [];
  in
    entryLayers
    ++ (
      if ownSources != null
      then builtins.concatLists (map expandListed (builtins.foldl' (acc: x: [x] ++ acc) [] ownSources))
      else builtins.concatLists (map expandChild names)
    );

  # Entries are highest-priority first (PATH-like); templated entries
  # (containing "{") are runtime-only and skipped at build time.
  expandEntry = masterDir: masterFile: entry: let
    p =
      if entry == "."
      then masterDir
      else masterDir + "/${entry}";
  in
    if builtins.match ".*[{].*" entry != null
    then []
    else if !(builtins.pathExists p)
    then []
    else if isDirectory p
    then expandDir masterFile p []
    else if toString p == toString masterFile
    then []
    else [parseFile p];
in
  configFile: let
    masterDir = dirOf configFile;
    master = parseFile configFile;
    sources = master.config.sources or [];
    reversed = builtins.foldl' (acc: x: [x] ++ acc) [] sources;
    layers = builtins.concatLists (map (expandEntry masterDir configFile) reversed);
  in
    builtins.foldl' (acc: layer: recursiveUpdate acc layer) master layers
