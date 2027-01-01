{
  self ? null,
  __,
  root ? self.outPath or ../../.,
  config,
  ...
}: let
  inherit (__.attrsets) isAttrs mapAttrs;
  inherit (__.filesystem) asPath;

  absolute = root: mapAttrs (
    _: stem:
      if isAttrs stem
      then absolute stem
      else if stem == ""
      then root
      else asPath [root stem]
  );

  mkPaths = {
    root,
    config ? {},
    paths ? config.paths or {},
  }:
    absolute root paths // {stems = paths;};
in
  mkPaths {inherit root config;}
