{
  lib,
  pkgs,
}: let
  inherit (lib.attrsets) isAttrs;
  inherit (lib.lists) filter isList optionals toList;
  inherit (pkgs.stdenv.hostPlatform) isDarwin isLinux;
  forDarwin = list: optionals isDarwin list;
  forLinux = list: optionals isLinux list;

  /**
  Normalize a value, a list, or an options attrset into a list.

  A non-attrset argument is taken as the value to normalize. An attrset carries
  the value in `value`, plus `filterNulls` and `filterFalse`, both defaulting to
  `true`.

  # Input

  >`a | [a] | null`
  : the value to normalize

  >`{ value :: a | [a] | null ?; filterNulls :: bool ?; filterFalse :: bool ?; }`
  : the value in `value`, plus options; both options default to `true`

  # Decisions

  - An attrset argument is read as options; anything else is the value.
  - The value is normalized with `toList`, which wraps rather than flattens and
    turns `null` into `[ null ]`.
  - Entries equal to `null` are dropped unless `filterNulls = false`; entries
    equal to `false` are dropped unless `filterFalse = false`.
  - Empty strings are values, not empties, and are preserved.

  # Output

  >`[a]`
  : the normalized list

  # Caveats

  - A misspelled option key is ignored and silently falls back to the default.
  - `filterFalse` only removes `false`; it leaves `null` alone.
  - Nested lists stay single entries; nothing is flattened.

  # Dependencies

  - `lists.construction`   - toList
  - `lists.transformation` - filter
  - `types.predicates`     - isAttrs, isList

  # Type
  ```nix
  asList :: a | [a] | null | {
    value :: a | [a] | null,   # optional, default null
    filterNulls :: bool,       # optional, default true
    filterFalse :: bool,       # optional, default true
  } -> [a]
  ```

  # Examples

  - `asList "foo"`

  ```nix
  ["foo"]
  ```

  - `asList ["foo" null "bar" false]`

  ```nix
  ["foo" "bar"]
  ```

  - `asList null`

  ```nix
  []
  ```

  - `asList ""`

  ```nix
  [""]
  ```

  - `asList { value = ["foo" null false "bar"]; }`

  ```nix
  ["foo" "bar"]
  ```

  - `asList { value = ["foo" null false "bar"]; filterNulls = false; }`

  ```nix
  ["foo" null "bar"]
  ```

  - `asList { value = ["foo" null false "bar"]; filterNulls = false; filterFalse = false; }`

  ```nix
  ["foo" null false "bar"]
  ```
  */
  asList = args: let
    isOpts = isAttrs args && !(isList args);
    value =
      if isOpts
      then args.value or null
      else args;

    doFilterNulls =
      if isOpts
      then args.filterNulls or true
      else true;
    doFilterFalse =
      if isOpts
      then args.filterFalse or true
      else true;
    base = toList value;
    afterNulls =
      if doFilterNulls
      then filter (val: val != null) base
      else base;
    result =
      if doFilterFalse
      then filter (val: val != false) afterNulls
      else afterNulls;
  in
    result;
in {inherit asList forDarwin forLinux;}
