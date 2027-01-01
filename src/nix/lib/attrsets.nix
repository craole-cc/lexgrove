{lib}: let
  inherit (lib.attrsets) foldlAttrs;

  # Merge one optional attribute set from each member; later names win.
  members = {
    collect = field:
      foldlAttrs (result: _: member: result // (member.${field} or {})) {};
  };
in {inherit members;}
