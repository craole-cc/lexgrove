{lib, ...}: let
  inherit (lib.filesystem) extensionOf;
  inherit (lib.trivial.importers) formats;
in
  path: let
    format = extensionOf path;
    parser = formats.${format} or (throw "Unsupported configuration format: ${toString format}");
  in
    parser path
