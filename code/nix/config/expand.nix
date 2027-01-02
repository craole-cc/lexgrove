{
  lix,
  stems,
  ...
}: let
  inherit (lix.attrsets) attrNames isAttrs mapAttrs;
  inherit (lix.lists) concatMap filter isList;
  inherit (lix.strings) isString replaceStrings;
  flatten = prefix: tree:
    concatMap (name: let
      value = tree.${name};
      key =
        if name == "root"
        then prefix
        else "${prefix}.${name}";
    in
      if isAttrs value
      then flatten key value
      else [{inherit key value;}])
    (attrNames tree);
  entries = filter (entry: entry.key != "paths") (flatten "paths" stems);
  expand = replaceStrings (map (entry: "{${entry.key}}") entries) (map (entry: entry.value) entries);
  walk = value:
    if isString value
    then expand value
    else if isList value
    then map walk value
    else if isAttrs value
    then mapAttrs (_: walk) value
    else value;
in
  walk
