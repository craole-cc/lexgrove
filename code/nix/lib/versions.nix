{lix, ...}: let
  inherit (lix.attrsets) attrByPath isDerivation;
  inherit (lix.lists) asList findFirst head isList length optionals take;
  inherit (lix.strings) concatStringsSep hasPrefix isString match removePrefix;
  inherit (lix.versions) splitVersion;
  concat = concatStringsSep;
  getVersion' = {
    name,
    package,
    version,
    pkgs,
    ...
  }: let
    resolved =
      if package == null
      then null
      else if isDerivation package
      then package
      else if isString package
      then pkgs.${package} or (throw "${name}: package '${package}' not found in pkgs")
      else if isList package
      then
        attrByPath package
        (throw "${name}: package path '${concat "." package}' not found in pkgs")
        pkgs
      else throw "${name}: expected a derivation, package name, attribute path, or null";

    actual =
      if resolved != null
      then resolved.version or (throw "${name}: resolved package has no version")
      else null;

    parts = {
      expected = splitVersion version;
      actual = optionals (actual != null) (splitVersion actual);
    };
  in
    if resolved == null
    then null
    else if take (length parts.expected) parts.actual == parts.expected
    then resolved
    else throw "Expected ${name} version ${version}, got ${actual}";

  /**
    Build the final version string for a resolved package: derives a
    static version from `package.version`/`pname` parsing, falls back to
    a shell probe against `exe` if that's unavailable, and combines
    whichever succeeds with `revision`.

    Derivation, tried in order:
      1.`package.version`, if set and non-empty
      2.the leading dotted-number sequence in `pname` (with the `pname-`
        prefix stripped from `name` first, if both are set) or bare `name`
        otherwise, tolerating an optional leading `v`/`V`

    If neither yields a value, and `args` is non-empty, falls back to a
    shell probe: runs `exe` with `args` (string or list, normalized via
    `asList`) plus `extra` trailing text, discards stderr, and greps the
    first dotted-number sequence out of stdout. The probe is only ever
    embedded as a `$(...)` shell substitution in the returned string,
    never executed at eval time.

    Final combination, in priority order:
      1. derived + `revision`  -> "`derived` (`revision`)"
      2. derived alone         -> "`derived`"
      3. probe + `revision`    -> "$(probe) (`revision`)"
      4. `revision` alone      -> "`revision`"
      5. probe alone           -> "$(probe)"
      6. nothing resolved      -> `null`

    # Inputs
    `package`
    : the resolved derivation to inspect

    `revision`
    : git short-rev/rev string, or `null` if unavailable

    `exe`
    : path to the executable to probe, used only if derivation fails and
      `args` is non-empty

    `args`
    : version flag(s) to pass, e.g. `"--version"` or `["-V"]`; normalized
      via `asList`; empty/`null` disables the probe entirely

    `extra`
    : additional trailing shell text appended after `args`; default `""`

    # Type
    ```nix
    getVersion :: { package :: derivation, revision :: string?, exe :: string, args :: string | [string] | null, extra :: string? } -> string | null
    ```

    # Examples
    ```nix
    getVersion { package = pkgs.ripgrep; revision = null; exe = "..."; args = null; }
    ```
    ```sh
    "14.1.0"
    ```

    - getVersion { package = someFlakeOutputWithNoVersion; revision = "ae79109"; exe = "/nix/store/.../bin/treefmt"; args = "--version"; }
    > "$(/nix/store/.../bin/treefmt --version  2>/dev/null | grep -oE '[0-9]+(\\.[0-9]+)+' | head -n1) (ae79109)"

    - getVersion { package = someFlakeOutputWithNoVersion; revision = null; exe = "..."; args = null; }
  null
  */
  getVersion = {
    package,
    revision ? null,
    exe,
    args ? null,
    extra ? "",
  }: let
    derived = let
      raw = package.version or null;
      fromName = let
        name = package.pname or package.name or "";
        pname = package.pname or null;
        stripped =
          if pname != null && hasPrefix "${pname}-" name
          then removePrefix "${pname}-" name
          else name;
        matches = match "[vV]?([0-9]+([.][0-9]+)*).*" stripped;
      in
        if matches != null
        then head matches
        else null;
    in
      if raw != null && raw != ""
      then raw
      else fromName;

    #> One flag-set per attempt. Explicit `args` -> exactly one attempt.
    #> `null` -> try each of the default flags in turn. `false`/`[]` -> no probe.
    flagCandidates =
      if args == false || args == []
      then []
      else if args != null
      then [(asList args)]
      else
        map (flag: [flag]) [
          "--version"
          "-V"
          "version"
        ];

    probe =
      if derived == null && flagCandidates != []
      then let
        attempts = map (flags: "${exe} ${concat " " flags} ${extra} 2>/dev/null") flagCandidates;
        joined = concat " || " attempts;
      in "{ ${joined}; } | grep -oE '[0-9]+(\\.[0-9]+)+' | head -n1"
      else null;
  in
    findFirst (candidate: candidate != null) null [
      (
        if derived != null && revision != null
        then "${derived} (${revision})"
        else null
      )
      (
        if derived != null
        then derived
        else null
      )
      (
        if revision != null && probe != null
        then "$(${probe}) (${revision})"
        else null
      )
      (
        if revision != null
        then revision
        else null
      )
      (
        if probe != null
        then "$(${probe})"
        else null
      )
    ];
in {inherit getVersion getVersion';}
