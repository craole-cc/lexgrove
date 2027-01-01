{
  __,
  configFile,
  ...
}: let
  inherit (__.attrsets) attrNames isAttrs mapAttrs;
  inherit (__.filesystem) asPath;
  inherit (__.lists) concatMap filter isList;
  inherit (__.strings) isString replaceStrings;
  inherit (__.trivial) importTOML;

  join = parent: child:
    if parent == ""
    then child
    else asPath [parent child];

  resolve = parent: tree: let
    here =
      if tree ? root
      then join parent tree.root
      else parent;
  in
    {root = here;}
    // mapAttrs (_: value:
      if isAttrs value
      then resolve here value
      else join here value)
    (removeAttrs tree ["root"]);

  flatten = prefix: tree:
    concatMap (name: let
      value = tree.${name};
      key =
        if name == "root"
        then prefix
        else if prefix == ""
        then name
        else "${prefix}.${name}";
    in
      if isAttrs value
      then flatten key value
      else [{inherit key value;}])
    (attrNames tree);

  raw = importTOML configFile;

  relative = resolve "" raw.paths;

  entries =
    filter (entry: entry.key != "paths")
    (flatten "paths" relative);

  expand =
    replaceStrings
    (map (entry: "{${entry.key}}") entries)
    (map (entry: entry.value) entries);

  walk = value:
    if isString value
    then expand value
    else if isList value
    then map walk value
    else if isAttrs value
    then mapAttrs (_: walk) value
    else value;
in
  walk raw // {paths = relative;}
