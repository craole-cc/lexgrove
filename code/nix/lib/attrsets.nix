{lix}: let
  inherit (lix.attrsets) attrNames foldlAttrs isAttrs optionalAttrs recursiveUpdateUntil;
  inherit (lix.lists) foldl' isList;

  attrsOrEmpty = value: optionalAttrs (isAttrs value) value;

  # Merge one optional attribute set from each member; later names win.
  collectAttrs = field:
    foldlAttrs (
      value: _: name:
        value // (name.${field} or {})
    ) {};

  mergeSafe = let
    baseMatcher = recursiveUpdateUntil (
      _path: left: right:
        !(isAttrs left && isAttrs right)
        || (right ? _type)
        || (left ? _type && attrNames right != [])
    );
  in
    args:
      if isList args
      then foldl' baseMatcher {} args
      else baseMatcher args;
in {
  inherit collectAttrs mergeSafe attrsOrEmpty;
  access = {inherit attrsOrEmpty;};
  aggregation = {inherit mergeSafe;};
  resolution = {
    inherit attrsOrEmpty collectAttrs;
    collect = collectAttrs;
  };
}
