{
  description = "Lexgrove: grow your vocabulary learning web app (Next.js, TypeScript, Tailwind CSS)";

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
      system:
        (import ./src/nix {
          inherit self system;
          configFile =
            if builtins.pathExists ./.config/main.toml
            then ./.config/main.toml
            else if builtins.pathExists ./.config/_.toml
            then ./.config/_.toml
            else if builtins.pathExists ./.config/mod.toml
            then ./.config/mod.toml
            else if builtins.pathExists ./.config/index.toml
            then ./.config/index.toml
            else ./.config/default.toml;
          inputs = {
            inherit (inputs) treefmt rust;
            nix = inputs.nixpkgs;
          };
        }).outputs
    );
}
