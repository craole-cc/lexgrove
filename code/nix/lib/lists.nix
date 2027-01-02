{lix, ...}: let
  inherit (lix.attrsets) isAttrs;
  inherit (lix.lists) filter isList optionals toList;
  inherit (lix.types) isDarwin isLinux;

  forDarwin = list: optionals isDarwin list;
  forLinux = list: optionals isLinux list;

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
