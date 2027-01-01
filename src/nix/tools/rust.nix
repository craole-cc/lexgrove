{
  config,
  inputs,
  lix,
  paths,
  pkgs,
}: let
  inherit (lix.filesystem) asPath;
  inherit (lix.attrsets) attrValues filterAttrs mapAttrs optionalAttrs;
  inherit (lix.meta) getCmd;
  inherit (lix.trivial) importTOML writeShellScriptBin;
  inherit (lix.versions) getVersion;

  rust = {
    config = config.toolchain.rust;
    cargo = importTOML (paths.rust + "/Cargo.toml");
    crate = rust.cargo.workspace.package or (throw "Cargo.toml must have a [workspace.package] section");
    pkgs = pkgs.extend inputs.rust.overlays.default;
    package = rust.pkgs.rust-bin.fromRustupToolchain {
      inherit (rust.config.default) channel components targets;
    };
  };

  topcoat = {
    enable = rust.config ? topcoat && (rust.config.topcoat.enable or true);

    packages = optionalAttrs topcoat.enable {
      topcoat-cli = getVersion {
        name = "topcoat";
        package = "topcoat-cli";
        inherit (rust.config.topcoat) version;
      };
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

    packages = optionalAttrs leptos.enable (
      mapAttrs (name: tool:
        getVersion {
          inherit name;
          inherit (tool) version;
          package = name;
        })
      (filterAttrs (name: tool: name != "enable" && (tool.enable or true)) rust.config.leptos)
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
      inherit (pkgs) pkg-config;
      rust = rust.package;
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
    inherit env;
    packages = attrValues packages;
  };
in {
  inherit (rust) config;
  inherit env packages shell formatters;
}
