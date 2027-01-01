{__}: let
  inherit (__.attrsets) attrNames foldlAttrs isAttrs recursiveUpdateUntil;
  inherit (__.lists) foldl' isList;

  # Merge one optional attribute set from each member; later names win.
  members = {
    collect = field:
      foldlAttrs (result: _: member: result // (member.${field} or {})) {};
  };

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
in {inherit members mergeSafe;}
