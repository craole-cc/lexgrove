{
  config,
  inputs,
  lib,
  paths,
  pkgs,
}: let
  mod = "rust";
  inherit (lib.attrsets) attrValues filterAttrs mapAttrs optionalAttrs;
  inherit (lib.derivations) getCmd pkgsFrom;
  inherit (lib.filesystem) asPath;
  inherit (lib.trivial) importTOML writeShellScriptBin;

  rust = {
    config = config.toolchain.${mod};
    cargo = importTOML paths.code.${mod}.cargo;
    crate = rust.cargo.workspace.package or (throw "Cargo.toml must have a [workspace.package] section");
    pkgs = pkgs.extend inputs.rust.overlays.default;
    package = rust.pkgs.rust-bin.fromRustupToolchain {
      inherit (rust.config.default) channel components targets;
    };

    env = let
      mk = stem: asPath [rust.package stem];
    in {
      PRJ_TITLE = config.application.name;
      PRJ_NAME = config.application.slug;
      PRJ_PREFIX = config.application.env_prefix;
      PRJ_DESCRIPTION = config.application.description;
      PRJ_REPOSITORY = rust.crate.repository;
      PRJ_VERSION = rust.crate.version;
      PRJ_VERSION_RUST = rust.config.default.channel;
      RUSTC = mk ["bin" "rustc"];
      RUSTDOC = mk ["bin" "rustdoc"];
      RUSTUP_TOOLCHAIN = mk [];
      RUST_SRC_PATH = mk ["lib" "rustlib" "src" "rust" "library"];
    };

    shell = pkgs.mkShell {
      inherit (rust) env;
      packages = attrValues packages;
    };
  };

  resolved = pkgsFrom {
    inherit pkgs;
    inputs = {};
    required = true;
    sources =
      {pkg-config = null;}
      // optionalAttrs topcoat.enable {topcoat-cli = null;}
      // optionalAttrs leptos.enable (mapAttrs (_: _: null) leptos.tools);
  };
  requireVersion = name: version: let
    inherit (resolved.records.${name}) package;
  in
    if package.version == version
    then package
    else throw "Expected ${name} ${version}, got ${package.version}";

  topcoat = {
    enable = rust.config ? topcoat && (rust.config.topcoat.enable or true);

    packages = optionalAttrs topcoat.enable {
      topcoat-cli = requireVersion "topcoat-cli" rust.config.topcoat.version;
    };

    formatters = optionalAttrs topcoat.enable {
      topcoat = writeShellScriptBin "topcoat" ''
        export PATH="${asPath [rust.package "bin"]}:$PATH"
        exec ${getCmd {
          path = "topcoat-cli";
          command = "topcoat";
          set = topcoat.packages;
          strict = true;
        }} "$@"
      '';
    };
  };

  leptos = {
    enable = rust.config.leptos.enable or false;
    tools = filterAttrs (name: tool: name != "enable" && (tool.enable or true)) (rust.config.leptos or {});

    packages = optionalAttrs leptos.enable (
      mapAttrs (name: tool: requireVersion name tool.version)
      leptos.tools
    );

    formatters = optionalAttrs (!topcoat.enable && leptos.packages ? leptosfmt) {
      inherit (leptos.packages) leptosfmt;
    };
  };

  formatters = topcoat.formatters // leptos.formatters;

  packages =
    topcoat.packages
    // leptos.packages
    // {
      pkg-config = resolved.records.pkg-config.package;
      ${mod} = rust.package;
    };
in {
  inherit (rust) config;
  inherit (rust) env shell;
  inherit packages formatters;
}
