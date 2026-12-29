{
  description = "PhraseCraft — learn real English phrasal verbs & vocabulary (Next.js 15, TypeScript, Tailwind CSS v4)";

  # Pinned for reproducibility: Node 22 + pnpm 10 (fetchPnpmDeps fetcher v2).
  inputs.nixpkgs.url = "github:nixos/nixpkgs/nixos-25.05";

  outputs =
    { self, nixpkgs }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      forAllSystems = nixpkgs.lib.genAttrs systems;
    in
    {
      packages = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          lib = pkgs.lib;

          # Project source without local build artefacts / state.
          src = lib.cleanSourceWith {
            src = ./.;
            filter =
              path: _type:
              let
                rel = lib.removePrefix (toString ./.) (toString path);
              in
              !(lib.hasPrefix "/node_modules" rel
                || lib.hasPrefix "/.next" rel
                || lib.hasPrefix "/.git" rel
                || lib.hasPrefix "/test-results" rel
                || lib.hasPrefix "/playwright-report" rel
                || lib.hasPrefix "/coverage" rel
                || lib.hasPrefix "/.direnv" rel
                || lib.hasPrefix "/result" rel
                || lib.hasPrefix "/.np-bin" rel
                || lib.hasPrefix "/.nix-portable" rel);
          };

          # All pnpm dependencies, fetched hermetically from pnpm-lock.yaml.
          # After changing dependencies in the lockfile, rebuild once and copy
          # the "got:" hash from the mismatch error into the line below.
          pnpmDeps = pkgs.fetchPnpmDeps {
            inherit src;
            pnpm = pkgs.pnpm;
            fetcherVersion = 2;
            hash = lib.fakeHash;
          };
        in
        {
          phrasecraft = pkgs.stdenv.mkDerivation {
            pname = "phrasecraft";
            version = "1.0.0";
            inherit src;

            nativeBuildInputs = [
              pkgs.nodejs_22
              pkgs.pnpm
            ];

            # Next standalone tracing copies whatever it needs; keep native
            # binaries (SWC/sharp) untouched.
            dontStrip = true;

            buildPhase = ''
              runHook preBuild

              export HOME=$(mktemp -d)
              export NEXT_TELEMETRY_DISABLED=1
              # next.config.ts turns this into `output: "standalone"`.
              export NEXT_OUTPUT_STANDALONE=1

              if [ -d ${pnpmDeps}/node_modules ]; then
                cp -r ${pnpmDeps}/node_modules .
                chmod -R u+w node_modules
              else
                # fetcherVersion 2 produces a pnpm store instead of a ready
                # node_modules tree; link it up offline.
                pnpm install --offline --frozen-lockfile --store-dir=${pnpmDeps}
              fi

              pnpm build

              runHook postBuild
            '';

            installPhase = ''
              runHook preInstall

              mkdir -p $out/.next $out/bin
              cp -r .next/standalone/* $out/
              cp -r .next/static $out/.next/static
              cp -r public $out/public

              cat > $out/bin/phrasecraft <<'EOF'
              #!/bin/sh
              exec ${lib.getExe pkgs.nodejs_22} ${builtins.placeholder "out"}/server.js "$@"
              EOF
              chmod +x $out/bin/phrasecraft

              runHook postInstall
            '';

            meta = {
              description = "PhraseCraft — vocabulary & phrasal-verb learning web app";
              mainProgram = "phrasecraft";
            };
          };

          default = self.packages.${system}.phrasecraft;
        }
      );

      apps = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          lib = pkgs.lib;
        in
        {
          default = {
            type = "app";
            program = lib.getExe self.packages.${system}.phrasecraft;
          };
        }
      );

      devShells = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          lib = pkgs.lib;
        in
        {
          default = pkgs.mkShell {
            packages = [
              pkgs.nodejs_22
              pkgs.pnpm
              pkgs.git
            ]
            ++ lib.optionals pkgs.stdenv.isLinux [ pkgs.chromium ];

            # Point Playwright at the Nix Chromium (linux dev shell only).
            PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = lib.optionalString pkgs.stdenv.isLinux "${pkgs.chromium}/bin/chromium";
            NEXT_TELEMETRY_DISABLED = "1";

            shellHook = ''
              echo "PhraseCraft dev environment (Node $(node --version), pnpm $(pnpm --version))"
              echo "  pnpm install   install JavaScript dependencies"
              echo "  pnpm dev       start the dev server on http://localhost:3000"
              echo "  pnpm test      unit tests"
              echo "  pnpm test:e2e  Playwright end-to-end tests"
              echo "  pnpm db:seed   validate content / seed Supabase when configured"
            '';
          };
        }
      );

      formatter = forAllSystems (system: nixpkgs.legacyPackages.${system}.nixfmt);
    };
}
