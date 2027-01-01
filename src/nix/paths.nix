{
  self ? null,
  __,
  root ? self.outPath or ../../.,
  config,
  ...
}: let
  inherit (__.attrsets) isAttrs mapAttrs;
  inherit (__.filesystem) asPath;

  absolute = mapAttrs (
    _: stem:
      if isAttrs stem
      then absolute stem
      else if stem == ""
      then root
      else asPath [root stem]
  );
in
  absolute config.paths // {stems = config.paths;}
