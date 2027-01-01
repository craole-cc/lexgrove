{
  self ? null,
  __,
  root ? ../../.,
  config,
  ...
}: let
  inherit (__.attrsets) isAttrs mapAttrs;

  absolute = mapAttrs (_: value:
    if isAttrs value
    then absolute value
    else if value == ""
    then root
    else "${root}/${value}");
in
  absolute config.paths // {stems = config.paths;}
