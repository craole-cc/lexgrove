{lib, ...}: let
  inherit (lib.attrsets) attrNames attrsOrEmpty filterAttrs genAttrs hasAttr intersectAttrs isAttrs optionalAttrs mapAttrs;
  inherit (lib.debug) withContext;
  inherit (lib.filesystem) asPath resolveConfigFile mkPaths toConfigPath;
  inherit (lib.lists) concatMap filter isList;
  inherit (lib.strings) isString replaceStrings;
  inherit (lib.trivial) functionArgs parseJSON parseTOML pathExists;

  parseConfig = input: let
    args =
      if isAttrs input
      then input
      else {path = input;};
    path = toConfigPath (args.path or null);
    checked = resolveConfigFile {
      inherit path;
      context = "resolving configuration";
    };

    parsers =
      {
        toml = parseTOML;
        json = parseJSON;
      }
      // (args.parsers or args.extraParsers or {});

    parser = parsers.${checked.format} or null;
  in
    assert withContext {
      name = "config format";
      assertion = parser != null;
      message = "no parser registered for format '${checked.format}'";
      context = "resolving configuration";
    };
      parser path;

  resolveConfig = {
    root,
    path,
  }: let
    parsed = parseConfig path;
    relativePaths = resolvePathTree "" (attrsOrEmpty (parsed.paths or {}));
    expanded = expandConfig relativePaths parsed;

    paths = mkPaths {
      inherit root;
      stems = parsed.paths or {};
    };

    toolchain = mkToolchain {
      config = expanded;
      inherit paths;
    };
  in
    expanded // {inherit paths toolchain;};

  resolvePathTree = parent: tree: let
    join = parent: child:
      if parent == ""
      then child
      else asPath [parent child];

    here =
      if tree ? root
      then join parent tree.root
      else parent;
  in
    {root = here;}
    // mapAttrs (_: value:
      if isAttrs value
      then resolvePathTree here value
      else join here value)
    (removeAttrs tree ["root"]);

  flattenPathTree = prefix: tree:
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
      then flattenPathTree key value
      else [{inherit key value;}])
    (attrNames tree);

  expandConfig = paths: config: let
    entries =
      filter (entry: entry.key != "paths")
      (flattenPathTree "paths" paths);

    expandString =
      replaceStrings
      (map (entry: "{${entry.key}}") entries)
      (map (entry: entry.value) entries);

    walk = value:
      if isString value
      then expandString value
      else if isList value
      then map walk value
      else if isAttrs value
      then mapAttrs (_: walk) value
      else value;
  in
    walk config;

  resolveToolchain = {
    name ? null,
    config,
  }: let
    root = attrsOrEmpty config;
    entries = attrsOrEmpty (root.toolchain or root);
    value =
      optionalAttrs (name != null)
      (attrsOrEmpty (entries.${name} or {}));
  in
    assert withContext {
      name =
        if name == null
        then "toolchain"
        else name;
      assertion = name == null || isString name;
      message = "tool name must be a string or null";
      context = "resolving tool configuration";
    };
      value
      // {
        __meta = {
          exists = name != null && hasAttr name entries;
          inherit entries;
        };
      };

  isEnabledToolchain = {
    name,
    config ? {},
    tool ? resolveToolchain {inherit name config;},
  }:
    assert withContext {
      inherit name;
      assertion = (tool ? __meta) && (tool.__meta ? exists);
      message = "resolved tool is missing __meta.exists";
      context = "checking whether the tool is defined and enabled";
    };
      tool.__meta.exists && (tool.enable or true);

  discoverTools = {
    config ? {},
    paths ? config.paths or {},
  }: let
    resolved = resolveToolchain {inherit config;};
    inherit (resolved.__meta) entries;
    toolPaths = attrsOrEmpty paths;
    pathFor = name: asPath [toolPaths.tools "${name}.nix"];
  in
    assert withContext {
      name = "tools";
      assertion = toolPaths ? tools;
      message = "missing paths.tools";
      context = "discovering tool modules";
    };
      genAttrs
      (filter (name: pathExists (pathFor name)) (attrNames entries))
      pathFor;

  mkToolchain = {
    config ? {},
    paths ? config.paths or {},
    ...
  } @ args: let
    codePaths = attrsOrEmpty paths.code;
    nixPaths = attrsOrEmpty (codePaths.nix or {});
    discovered = discoverTools {
      inherit config;
      paths = nixPaths;
    };

    toolchain =
      mapAttrs (
        name: path: let
          module = import path;
          available = args // {inherit toolchain;};
        in
          module (intersectAttrs (functionArgs module) available)
      ) (
        filterAttrs
        (name: _: isEnabledToolchain {inherit name config;})
        discovered
      );
  in
    toolchain;
in {
  inherit mkToolchain parseTOML;
  parse = parseConfig;
  resolve = resolveConfig;
  toolchain = {inherit mkToolchain resolveToolchain isEnabledToolchain discoverTools;};
}
