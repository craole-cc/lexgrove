{
  inputs,
  system,
  src ? ../../.,
  cargoToml ? src + "/src/rust/Cargo.toml",
  lib,
  pkgs ?
    import (inputs.nixpkgs or {}) {
      inherit system;
      overlays = [(import (inputs.rust or {}))];
    },
}: let
  inherit (lib.filesystem) asPath;
  inherit (lib.attrsets) attrValues filterAttrs mapAttrs mapAttrs' nameValuePair optionalAttrs;
  inherit (lib.meta) getCmd;
  inherit (lib.lists) take;
  inherit (lib.trivial) importTOML;
  inherit (lib.versions) splitVersion;
  inherit (lib) projectConfig;

  config = let
    cargo = importTOML cargoToml;
    inherit (cargo) workspace;
    project = projectConfig;
    toolchain = project.toolchain.rust;
    tools = removeAttrs toolchain ["enable" "version" "development" "default" "commands" "leptos"];
  in {
    inherit cargo workspace project toolchain tools;
    inherit (project) application;
    inherit (toolchain.default) channel components targets;
    package = workspace.package or (throw "Cargo.toml must have a [package] section");
  };

  toolNames = {
    topcoat = "topcoat-cli";
  };

  toolPackages = mapAttrs' (name: tool: let
    packageName = toolNames.${name} or (throw "No Nix package mapping for Rust tool ${name}");
    package = pkgs.${packageName};
    expectedVersion = tool.version;
    actualVersion = package.version or (throw "Package ${packageName} has no version");
    expectedParts = splitVersion expectedVersion;
    actualParts = splitVersion actualVersion;
  in
    nameValuePair packageName (
      if take (builtins.length expectedParts) actualParts == expectedParts
      then package
      else throw "Expected ${name} version ${expectedVersion}, got ${actualVersion}"
    )) (filterAttrs (_: tool: tool.enable or true) config.tools);

  leptosPackages =
    if config.toolchain.leptos.enable or false
    then
      mapAttrs (name: tool: let
        package = pkgs.${name};
      in
        if package.version == tool.version
        then package
        else throw "Expected ${name} ${tool.version}, got ${package.version}")
      (filterAttrs (name: tool: name != "enable" && (tool.enable or true)) config.toolchain.leptos)
    else {};

  packages =
    toolPackages
    // leptosPackages
    // {
      inherit (pkgs) pkg-config;
      rust = pkgs.rust-bin.fromRustupToolchain {
        inherit (config) channel components targets;
      };
    };

  formatter = pkgs.writeShellScriptBin "topcoat" ''
    export PATH="${asPath [packages.rust "bin"]}:$PATH"
    exec ${getCmd {
      path = "topcoat-cli";
      command = "topcoat";
      set = packages;
      strict = true;
    }} "$@"
  '';

  env = let
    mk = stem: asPath [packages.rust stem];
  in {
    PRJ_TITLE = config.application.name;
    PRJ_NAME = config.application.slug;
    PRJ_PREFIX = config.application.env_prefix;
    PRJ_DESCRIPTION = config.application.description;
    PRJ_REPOSITORY = config.package.repository;
    PRJ_VERSION = config.package.version;
    PRJ_VERSION_RUST = config.channel;
    RUSTC = mk ["bin" "rustc"];
    RUSTDOC = mk ["bin" "rustdoc"];
    RUSTUP_TOOLCHAIN = mk [];
    RUST_SRC_PATH = mk ["lib" "rustlib" "src" "rust" "library"];
  };

  shell = pkgs.mkShell {
    packages = [packages.rust packages.pkg-config] ++ attrValues toolPackages ++ attrValues leptosPackages;
    inherit env;
  };
in
  {inherit config env packages shell;} // optionalAttrs (config.toolchain.topcoat.enable or true) {inherit formatter;}
