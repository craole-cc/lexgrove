{
  lib,
  root,
  stems,
  ...
}: let
  inherit (lib.attrsets) isAttrs mapAttrs;
  inherit (lib.filesystem) asPath mkPaths;

  resolve = parent: tree: let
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
      then resolve here value
      else join here value)
    (removeAttrs tree ["root"]);
  relative = resolve "" stems;
in
  (mkPaths {
    inherit root;
    stems = relative;
  })
  // {__meta = {stems = relative;};}
