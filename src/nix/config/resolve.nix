{lib, ...}: let
  inherit (lib.attrsets) recursiveUpdate;
  inherit (lib.filesystem) extensionOf;
  inherit (lib.strings) removePrefix removeSuffix splitString;
  inherit (lib.trivial.importers) formats;

  parseFile = path: let
    format = extensionOf path;
    parser = formats.${format} or (throw "Unsupported configuration format: ${toString format}");
  in
    parser path;

  supported = path: builtins.hasAttr (extensionOf path) formats;

  # Depth-first; sibling names come from attrNames, which Nix returns sorted.
  collectFiles = dir: let
    entries = builtins.readDir dir;
  in
    builtins.concatLists (map (name: let
        p = dir + "/${name}";
        kind = entries.${name};
      in
        if kind == "directory"
        then collectFiles p
        else if kind == "regular" && supported p
        then [p]
        else [])
      (builtins.attrNames entries));

  isDirectory = p: (builtins.tryEval (builtins.readDir p)).success;

  # A folder file's key path is its directory path below the folder plus its
  # file stem: toolchain/next/commands.toml -> toolchain.next.commands.
  wrapFile = folder: file: let
    rel = removePrefix "${toString folder}/" (toString file);
    parts = splitString "/" rel;
    wrapParts = ps: value:
      if ps == []
      then value
      else if builtins.length ps == 1
      then {${removeSuffix ".${extensionOf file}" (builtins.head ps)} = value;}
      else {${builtins.head ps} = wrapParts (builtins.tail ps) value;};
  in
    wrapParts parts (parseFile file);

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
    then map (wrapFile p) (builtins.filter (f: toString f != toString masterFile) (collectFiles p))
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
