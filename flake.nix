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
          configFile = ./.config/main.toml;
          inputs = {
            inherit (inputs) treefmt rust;
            nix = inputs.nixpkgs;
          };
        }).outputs
    );
}
