{
  lix,
  root,
  paths,
  ...
}: let
  inherit (lix.attrsets) isAttrs mapAttrs;
  inherit (lix.filesystem) asPath mkPaths;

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
  relative = resolve "" paths;
in
  (mkPaths {
    inherit root;
    stems = relative;
  })
  // {__meta = {stems = relative;};}
