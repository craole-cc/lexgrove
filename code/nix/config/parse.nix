{lix, ...}: let
  inherit (lix.filesystem) extensionOf;
  inherit (lix.trivial.importers) formats;
in
  path: let
    format = extensionOf path;
    parser = formats.${format} or (throw "Unsupported configuration format: ${toString format}");
  in
    parser path
