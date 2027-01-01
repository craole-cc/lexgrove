{
  description = "Lexgrove: grow your vocabulary (Next.js 15, TypeScript, Tailwind CSS v4)";

  inputs = {
    nixpkgs = {
      type = "github";
      owner = "nixos";
      repo = "nixpkgs";
      ref = "nixos-unstable";
    };
    rust = {
      type = "github";
      owner = "oxalica";
      repo = "rust-overlay";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    treefmt = {
      type = "github";
      owner = "numtide";
      repo = "treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    utils = {
      type = "github";
      owner = "numtide";
      repo = "flake-utils";
    };
  };

  outputs = {self, ...} @ inputs:
    inputs.utils.lib.eachDefaultSystem (
      system: let
        src = ./src/nix;

        lix = import ./src/lix.nix {
          configFile = ./.app.toml;
          pkgs = import inputs.nixpkgs {
            inherit system;
            overlays = [inputs.rust.overlays.default];
          };
        };
        inherit (lix.attrsets) collectAttrs genAttrs hasAttr optionalAttrs mkToolchain;

        toolchain = mkToolchain {
          inherit inputs lix self system src;
          overrides.treefmt.source = inputs.treefmt;
        };
        collectTool = name:
          optionalAttrs
          (hasAttr name toolchain)
          (collectAttrs name toolchain);
      in
        {
          inherit (toolchain.default) devShells;
          formatter = toolchain.treefmt.formatter or lix.pkgs.alejandra;
          checks = collectTool "checks";
        }
        // genAttrs ["apps" "packages"] collectTool
    );
}
