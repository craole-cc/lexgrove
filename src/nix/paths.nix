{
  self ? null,
  lix,
  root ? self.outPath or ../../.,
  config,
  ...
}: let
  inherit (lix.attrsets) isAttrs mapAttrs;
  inherit (lix.filesystem) asPath;

  absolute = mapAttrs (_: value:
    if isAttrs value
    then absolute value
    else asPath [root value]);
in
  absolute config.paths
