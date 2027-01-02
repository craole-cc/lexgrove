{
  description = "Lexgrove: grow your vocabulary learning web app (Next.js, TypeScript, Tailwind CSS)";

  inputs = {
    nixpkgs = {
      type = "github";
      owner = "nixos";
      repo = "nixpkgs";
      ref = "nixos-unstable";
    };
    rust-overlay = {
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

  outputs = inputs:
    inputs.utils.lib.eachDefaultSystem (system:
      (import ./code/nix {
        inherit system;
        inputs =
          inputs
          // (with inputs; {
            nix = nixpkgs;
            fmt = treefmt;
            rs = rust-overlay;
          });
      }).outputs);
}
