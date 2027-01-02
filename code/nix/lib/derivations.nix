{
  lix,
  pkgs,
}: let
  inherit (lix.attrsets) attrNames attrValues filterAttrs genAttrs getAttrFromPath getBin hasAttrByPath isAttrs mapAttrs mapAttrs' mergeSafe nameValuePair optionalAttrs;
  inherit (lix.debug) withContext;
  inherit (lix.filesystem) readDir;
  inherit (lix.lists) elem filter findFirst last optionals toList unique;
  inherit (lix.meta) getExe';
  inherit (lix.strings) concatStringsSep hasPrefix hasSuffix isString removeSuffix concat;
  inherit (lix.trivial) functionArgs unsafeDiscardStringContext;
  inherit (lix.versions) getVersion;

  fromInputs = {
    inputs,
    system,
    input,
  }: let
    packages = {
      sys = inputs.${input}.packages.${system} or null;
      legacy = inputs.${input}.legacyPackages.${system} or null;
      fmt = inputs.${input}.formatter.${system} or null;
    };
  in
    with packages;
      if sys != null && sys != {}
      then sys
      else if legacy != null && legacy != {}
      then legacy
      else optionalAttrs (fmt != null) {${input} = fmt;};

  # -- pkgOf

  /**
  Resolve a single package by name, trying `input`'s flake package set
  first, then `pkgs`.

  Either `pkgs` or `system` must resolve to a real value: if `pkgs` is
  given, `system` defaults to `pkgs.stdenv.hostPlatform.system`; otherwise
  `system` must be supplied explicitly. Throws if neither is available.

  Candidate names are tried against both sources, in order:
  1. the explicit `target`, if given;
  2. `"default"` (the flake's own default package output);
  3. best-effort suffix-stripped variants of `input` (e.g.
    `"treefmt-nix"` -> `"treefmt"`, via the `-nix`/`.nix`/`-flake`
    suffixes), since an input's name and its package's attribute name
    frequently differ and can't be inferred with certainty - a hit here
    is a guess, not a guarantee, so double-check the resolved package
    if `target` was left unset and the result looks unexpected.

  The returned `name` reflects whichever candidate actually resolved
  (e.g. `"treefmt"`, not the `input` string `"treefmt-nix"`), not
  necessarily `target` itself.

  Pass `target` explicitly whenever the package's real attribute name is
  known and doesn't match `input` or `"default"` - this both guarantees
  the correct package and skips the guesswork.

  When `required` is true, throws if no candidate resolves in either
  source, listing every name that was tried. Otherwise returns `null` on
  a full miss.

  # Inputs
  `inputs`
  : the flake's own `inputs` attrset, used to resolve `input`'s flake
    outputs

  `input`
  : name of the flake input to look up the package under, e.g.
    `"treefmt-nix"`

  `target`
  : explicit attribute name to resolve, tried before `"default"` and the
    suffix-stripped guesses; default `null` (skip straight to guessing)

  `exe`
  : optional binary name within the resolved package to expose as `.exe`
    via `getExe'`; when omitted, the package's declared main program or
    package name is used

  `transform`
  : optional function applied to the resolved package before deriving records,
    executable paths and metadata; defaults to the identity function. A named
    argument function receives `package`, `source`, `builders` and `__` for builds
    that need source patches or builders.

  `alias`
  : optional command name to expose as a symlink package in `.alias`

  `pkgs`
  : an already-instantiated `pkgs` to fall back to and to derive `system`
    from; default `null` (falls back to importing `inputs.nix`
    directly using `system`)

  `system`
  : target system string, default `pkgs.stdenv.hostPlatform.system` when
    `pkgs` is given, otherwise must be supplied

  `required`
  : whether a full miss throws (`true`) or returns `null` (`false`),
    default `false`

  # Type
  > pkgOf :: { inputs :: AttrSet, input :: string, target :: string?, exe :: string?, alias :: string?, pkgs :: AttrSet?, system :: string?, required :: bool? } -> { name :: string, package :: derivation, exe :: string, command :: string, alias :: derivation?, paths :: { executable :: path, binary :: path, store :: path } } | null

  # Examples
  > pkgOf { inherit `inputs` `pkgs`; `input` = _"treefmt-nix"_; `target` = _"treefmt"_; }

  ```nix
  {
    name = "treefmt";
    package = «derivation treefmt-2.x.x»;
    command = "treefmt";
    exe = "/nix/store/.../bin/treefmt";
    paths = {...};
  }
  ```

  > pkgOf { inherit `inputs` `pkgs`; `input` = _"treefmt-nix"_; }

    ```nix
    { name = "treefmt"; package = «derivation treefmt-2.x.x»; ... }
    ```
    - (no `target` given - neither `"default"` nor `"treefmt-nix"` itself
    matched, but the `-nix` suffix-strip guess `"treefmt"` did, and `name`
    correctly reports that real match rather than the `input` string)

  > pkgOf { inherit inputs pkgs; input = "not-a-real-input"; required = true; }

    ```nix
    error: Unable to locate a package for input 'not-a-real-input' - tried: default, not-a-real-input. Pass `target` explicitly to pkgFor/pkgOf.
    ```
  */
  pkgOf = {
    inputs ? {},
    input ? null,
    target ? null,
    exe ? null,
    alias ? null,
    discover ? false,
    pkgs ? null,
    description ? null,
    system ?
      if pkgs != null
      then pkgs.stdenv.hostPlatform.system
      else null,
    required ? false,
    versionArgs ? null,
    transform ? package: package,
  }: let
    _name = "pkgOf";

    init = {
      inherit inputs pkgs;

      system = assert withContext {
        name = _name;
        context = "resolving system for package from input '${toString input}' or pkgs";
        assertion = system != null;
        message = "either `pkgs` or `system` must be provided.";
      }; system;

      source = {
        legacy =
          if pkgs != null
          then pkgs
          else import init.inputs.nix {inherit (init) system;};
        flakes = optionalAttrs (input != null) (fromInputs {
          inherit (init) system;
          inherit input inputs;
        });
      };
    };

    #> Names to try, in order:
    #> 1. the explicitly given `target`, if provided
    #> 2. "default" (the flake's own default package output)
    #> 3. best-effort suffix-stripped variants of `input`
    #>    (e.g. "treefmt-nix" -> "treefmt"), since an input's name
    #>    and its package's attribute name frequently differ and
    #>    can't be inferred reliably - these are guesses, not
    #>    guarantees, so a hit here should be spot-checked if the
    #>    resolved package looks unexpected
    suffixStripped =
      if input == null
      then []
      else let
        suffixes = ["-nix" ".nix" "-flake"];
        strip = suffix:
          if hasSuffix suffix input
          then removeSuffix suffix input
          else null;
        stripped = filter (name: name != null) (map strip suffixes);
      in
        unique stripped;

    candidateNames =
      if target != null
      then [target]
      else
        unique (
          (optionals (input != null) ["default" input])
          ++ suffixStripped
        );

    lookup = candidates: let
      findMatch = name: let
        src = init.source;
        flake = src.flakes.${name} or null;
        legacy = src.legacy.${name} or null;
      in
        if flake != null
        then {
          inherit name;
          value = flake;
          source =
            if input != null
            then input
            else "input";
        }
        else if legacy != null
        then {
          inherit name;
          value = legacy;
          source = "nixpkgs";
        }
        else null;
    in
      findFirst (candidate: candidate != null) null (map findMatch candidates);
    check = lookup candidateNames;

    eval =
      if check == null || check.value == null
      then null
      else let
        package =
          if functionArgs transform == {}
          then transform check.value
          else
            transform {
              package = check.value;
              inherit (init) inputs;
              source = src.outPath or null;
              builders = {inherit (init.source.legacy) applyPatches;};
              libraries = lix; #TODO: Is this right?
            };

        src =
          if input != null
          then init.inputs.${input} or null
          else check;

        paths = {
          outPath = src.outPath or null;
          executable = let
            mainProgram = package.meta.mainProgram or null;
          in
            if exe != null
            then getExe' package exe
            else if mainProgram != null
            then getExe' package mainProgram
            else getExe' package (package.pname or check.name);
          binary = "${getBin package}/bin";
          store = package.outPath or "${package}";
        };

        command = unsafeDiscardStringContext (baseNameOf paths.executable);

        revision =
          if check.source != "nixpkgs" && input != null
          then let
            flake = init.inputs.${input};
          in
            flake.shortRev or (flake.rev or null)
          else null;

        #> Lazy: `readDir` only runs if `bins` is forced and `discover` is set.
        #> Forcing it realises the package at eval time (IFD).
        discovered = let
          entries = readDir paths.binary;
          visible = filter (name: !(hasPrefix "." name)) (attrNames entries);
        in
          genAttrs visible (name: "${paths.binary}/${name}");
        version = getVersion {
          inherit package revision;
          exe = paths.executable;
          args = versionArgs;
        };
      in {
        inherit (check) name source;
        inherit command package paths revision src;

        exe = paths.executable;
        exeOf = executable: getExe' package executable;

        bins =
          if discover
          then discovered
          else {${command} = paths.executable;};

        inherit version;

        description =
          if description != null && description != ""
          then description
          else package.meta.description or null;

        alias =
          if alias == null
          then null
          else
            init.source.legacy.linkFarm alias [
              {
                name = "bin/${alias}";
                path = paths.executable;
              }
            ];
      };
  in
    if required
    then
      assert withContext {
        name = _name;
        context = "resolving package from input '${toString input}' or pkgs";
        assertion = eval != null;
        message = "Unable to locate a package for input '${toString input}' - tried: ${concat ", " candidateNames}. Pass `target` explicitly to pkgFor/pkgOf.";
      }; eval
    else eval;

  # -- pkgsFrom

  /**
    Resolve multiple named packages via `pkgOf`, one input per name.

    `sources` maps null | string | {input, target, exe, alias, description, versionArgs}
    `{codex = "llm-agents"; "hermes-agent" = "llm-agents";}` - this lets
    ambiguous names (present in more than one input) resolve to a specific
    input per-package, rather than relying on a single global priority
    order. Each package's own name is passed to `pkgOf` as `target`, so it
    resolves exactly that attribute rather than falling back to `"default"`
    or a suffix-stripped guess.

    Returns canonical package records under `records`, alongside grouped
    outputs: `binaries`, `commands`, `versions`, `origins`, `descriptions`,
    `packages`, and `names`. Package records are not flattened into the
    top-level namespace. Set `enableShorthand = true` only when a caller
    explicitly needs the legacy `bins`, `cmds`, and `vr3n` aliases.

    `system` is passed straight through to `pkgOf` only when explicitly
    given; when omitted, each `pkgOf` call derives it from `pkgs` itself,
    so passing an explicit `null` here can't shadow that derivation.

    # Inputs
    `inputs`
    : the flake's own `inputs` attrset, threaded through to every `pkgOf`
      call

    `sources`
    : attrset of package name -> input name, e.g.
      `{treefmt = "treefmt-nix";}`

    `pkgs`
    : an already-instantiated `pkgs`, threaded through to every `pkgOf`
      call; default `null`

    `system`
    : target system string, threaded through to every `pkgOf` call only
      when non-`null`; default `null`

    `required`
    : whether a miss on any individual package throws (`true`, via
      `pkgOf`'s own `required`) or is silently dropped from the result
      (`false`); default `false`

    # Type
    > pkgsFrom :: { inputs :: AttrSet, sources :: AttrSet, pkgs :: AttrSet?, system :: string?, required :: bool? } -> AttrSet

    # Examples
    - pkgsFrom { inherit inputs pkgs; sources = { treefmt = "treefmt-nix"; }; }

  ```nix
    { records.treefmt = {name = "treefmt"; package = «derivation»; ...}; names = ["treefmt"]; packages = [«derivation»]; binaries = {...}; }
  ```

    - pkgsFrom {
        inherit inputs pkgs;
        sources = {
          codex = "llm-agents";
          hermes-agent = "llm-agents";
          openclaw = "llm-agents";
          opencode = "llm-agents";
        };
      }

  ```nix
    { records = { codex = {...}; hermes-agent = {...}; openclaw = {...}; opencode = {...}; }; names = [...]; packages = [«codex» «hermes-agent» «openclaw» «opencode»]; binaries = {...}; }
  ```
    (four package names, all resolved from the same `llm-agents` input -
    `sources` repeats the input string per name since there's no
    same-input shortcut)
  */
  pkgsFrom = {
    inputs,
    sources,
    pkgs ? null,
    system ? null,
    required ? false,
    exclude ? [],
    aliases ? {},
    prefer ? {},
    enableShorthand ? false,
  }: let
    init = let
      prep = value:
        if value == null
        then {}
        else if isString value
        then {input = value;}
        else value;

      process = target: value: let
        source = prep value;
      in
        pkgOf (
          {
            inherit inputs pkgs required;
            alias = source.alias or null;
            description = source.description or null;
            discover = source.discover or false;
            exe = source.exe or null;
            input = source.input or null;
            target = source.target or target;
            versionArgs = source.versionArgs or null;
            transform = source.transform or (package: package);
          }
          // optionalAttrs (system != null) {inherit system;}
        );
    in
      filterAttrs (_: record: record != null) (mapAttrs process sources);

    records = let
      #> Keep only aliases where the target actually exists and isn't null
      valid =
        filterAttrs
        (name: target: init ? ${target} && init.${target} != null)
        aliases;

      #> Rename the keys to the alias names while pulling the values from init
      resolved =
        mapAttrs' (name: target: nameValuePair name init.${target})
        valid;
    in
      init // resolved;

    groups = {
      binaries = let
        merged = mergeSafe (map (record: record.bins) (attrValues init));
        pick = command: package:
          init.${package}.bins.${command}
          or (throw "pkgsFrom: prefer.${command} = \"${package}\", but that package provides no `${command}`");
      in
        merged // mapAttrs pick prefer;
      commands = mapAttrs (_: record: record.command) records;
      versions = mapAttrs (_: record: record.version) records;
      origins = mapAttrs (_: record: record.source) records;
      descriptions = mapAttrs (_: record: record.description) records;
      packages =
        filter
        (package: !(elem (package.pname or package.name or "") exclude))
        (map (record: record.package) (attrValues init));
      names = attrNames records;
    };

    shorthand = optionalAttrs enableShorthand {
      bins = groups.binaries;
      cmds = groups.commands;
      vr3n = groups.versions;
    };
  in
    groups // shorthand // {inherit records;};

  getPackage = name: set: let
    spec =
      if isAttrs name
      then name
      else {path = name;};
    path = toList spec.path;
  in
    if hasAttrByPath path set
    then getAttrFromPath path set
    else if spec.strict or false
    then throw "Package not found in supplied set: ${concatStringsSep "." path}"
    else getAttrFromPath path pkgs;

  getPackages = set: names:
    map (name: set.${name}) names;

  getCmd = args: let
    spec =
      if isAttrs args
      then args
      else {path = args;};
    path = toList (spec.path or (throw "getCmd requires a path"));
  in
    getExe'
    (getPackage spec (spec.set or {}))
    (spec.command or (last path));
in {inherit getCmd getPackage getPackages pkgOf pkgsFrom;}
