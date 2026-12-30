{
  description = "Lexgrove: grow your vocabulary (Next.js 15, TypeScript, Tailwind CSS v4)";

  #? Pinned for reproducibility: Node 22 + pnpm 10 (needs fetchPnpmDeps, added after 25.05).
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-25.11";
    treefmt = {
      url = "github:numtide/treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = {self, ...} @ inputs: let
    inherit (inputs.nixpkgs) legacyPackages lib;
    inherit (lib.attrsets) genAttrs;
    inherit (lib.lists) any;
    inherit (lib.meta) getExe;
    inherit (lib.sources) cleanSourceWith;
    inherit (lib.strings) hasPrefix removePrefix;

    systems = [
      "x86_64-linux"
      "aarch64-linux"
      "x86_64-darwin"
      "aarch64-darwin"
    ];

    # Call `f` with the package set of every supported system.
    forAllSystems = fn: genAttrs systems (system: fn legacyPackages.${system});

    # Formatter configuration for `nix fmt`, the dev shell and `nix flake check`.
    treefmtConfig = {
      projectRootFile = "flake.nix";

      programs = {
        alejandra.enable = true; # Nix
        prettier.enable = true; # TS, JS, JSON, CSS, HTML, Markdown, YAML
        shellcheck.enable = true; # shell scripts, .envrc
        shfmt.enable = true; # shell scripts, .envrc
        taplo.enable = true; # TOML
        sql-formatter = {
          enable = true; # SQL
          dialect = "postgresql"; #? for supabase
        };
      };

      # Generated files that should be left alone.
      settings.global.excludes = [
        "pnpm-lock.yaml"
        "next-env.d.ts"
      ];
    };

    treefmtFor = pkgs: (inputs.treefmt.lib.evalModule pkgs treefmtConfig).config.build;
  in {
    packages = forAllSystems (
      pkgs: let
        inherit (pkgs) fetchPnpmDeps nodejs_22 pnpm pnpmConfigHook;
        inherit (pkgs.stdenv) hostPlatform mkDerivation;
        inherit (hostPlatform) system;

        pname = "lexgrove";

        # Project source without local build artefacts / state.
        src = cleanSourceWith {
          src = ./.;
          filter = path: _type: let
            rel = removePrefix (toString ./.) (toString path);
            excluded = [
              "node_modules"
              ".next"
              ".git"
              "test-results"
              "playwright-report"
              "coverage"
              ".direnv"
              "result"
              ".np-bin"
              ".nix-portable"
            ];
          in
            !any (name: hasPrefix "/${name}" rel) excluded;
        };
      in {
        "${pname}" = mkDerivation {
          inherit pname src pnpm;

          version = "1.0.0";

          # All pnpm dependencies, fetched hermetically from pnpm-lock.yaml.
          # After changing dependencies in the lockfile, rebuild once and copy
          # the "got:" hash from the mismatch error into the line below.
          pnpmDeps = fetchPnpmDeps {
            inherit pname src pnpm;
            fetcherVersion = 2;
            hash = "sha256-zEdxcnfVvbw+5F/YROJ+ZRgN9NzrH4YozjvKZxQDKjU=";
            # Keep the fetcher's memory bounded: `pnpm install --force` holds
            # many tarballs in memory at once and OOMs on small builders.
            pnpmInstallFlags = [
              "--network-concurrency=1"
              "--fetch-retries=5"
            ];
            NODE_OPTIONS = "--max-old-space-size=512";
          };

          nativeBuildInputs = [
            nodejs_22
            pnpm
            # Runs `pnpm install --offline --frozen-lockfile` from the
            # prefetched store during the configure phase (needs `pnpmDeps`).
            pnpmConfigHook
          ];

          # Next standalone tracing copies whatever it needs; keep native
          # binaries (SWC/sharp) untouched.
          dontStrip = true;

          buildPhase = ''
            runHook preBuild

            export NEXT_TELEMETRY_DISABLED=1
            # next.config.ts turns this into `output: "standalone"`.
            export NEXT_OUTPUT_STANDALONE=1

            pnpm build

            runHook postBuild
          '';

          installPhase = ''
            runHook preInstall

            mkdir -p $out/.next $out/bin
            cp -r .next/standalone/* $out/
            cp -r .next/static $out/.next/static
            cp -r public $out/public

            cat > $out/bin/lexgrove <<'EOF'
            #!/bin/sh
            exec ${getExe nodejs_22} ${placeholder "out"}/server.js "$@"
            EOF
            chmod +x $out/bin/lexgrove

            runHook postInstall
          '';

          meta = {
            description = "Lexgrove: vocabulary & phrasal-verb learning web app";
            mainProgram = pname;
          };
        };

        default = self.packages.${system}.lexgrove;
      }
    );

    apps = forAllSystems (
      pkgs: let
        inherit (pkgs.stdenv.hostPlatform) system;
      in {
        default = {
          type = "app";
          program = getExe self.packages.${system}.default;
          meta.description = "Run the Lexgrove web app";
        };
      }
    );

    devShells = forAllSystems (
      pkgs: let
        inherit (pkgs.stdenv) isLinux;
      in {
        default = pkgs.mkShell {
          packages =
            builtins.attrValues {
              inherit
                (pkgs)
                nodejs_22
                pnpm
                git
                gh # GitHub CLI (deploy keys, PRs)
                openssh # ssh, ssh-keygen, ssh-add
                gum # styled shell output
                ;
            }
            ++ [(treefmtFor pkgs).wrapper]
            ++ lib.optionals isLinux [pkgs.chromium];

          # Point Playwright at the Nix Chromium (linux dev shell only).
          PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = lib.optionalString isLinux (lib.getExe pkgs.chromium);
          NEXT_TELEMETRY_DISABLED = "1";

          shellHook = ''
            title=$(gum style --bold --foreground 212 "Lexgrove dev environment")
            versions=$(gum style --faint "Node $(node --version) · pnpm $(pnpm --version)")

            row() {
              printf '%s  %s' \
                "$(gum style --bold --foreground 114 --width 14 "$1")" \
                "$2"
            }

            commands=$(gum join --vertical \
              "$(row "pnpm install" "install JavaScript dependencies")" \
              "$(row "pnpm dev" "start the dev server on http://localhost:3000")" \
              "$(row "pnpm test" "unit tests")" \
              "$(row "pnpm test:e2e" "Playwright end-to-end tests")" \
              "$(row "pnpm db:seed" "validate content / seed Supabase when configured")" \
              "$(row "nix fmt" "format the whole project")")

            gum style --border rounded --border-foreground 212 --padding "0 2" \
              "$title" "$versions" "" "$commands"

            unset -f row
            unset title versions commands
          '';
        };
      }
    );

    #? `nix fmt`
    formatter = forAllSystems (pkgs: (treefmtFor pkgs).wrapper);

    #? `nix flake check` fails on unformatted files.
    checks = forAllSystems (pkgs: {
      formatting = (treefmtFor pkgs).check self;
    });
  };
}
