{
  description = "Lexgrove: grow your vocabulary (Next.js 15, TypeScript, Tailwind CSS v4)";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    treefmt = {
      url = "github:numtide/treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = {
    self,
    nixpkgs,
    treefmt,
    ...
  }: let
    app = {
      name = "Lexgrove";
      pname = "lexgrove";
      mainProgram = app.pname;
      bin = "$out/bin/${app.pname}";
      programFor = system: getExe self.packages.${system}.default;
      description = "${app.name}: vocabulary & phrasal-verb learning web app";
      meta.description = "Run the ${app.name} web app";
      port = "3000";
      version = "0.1.0";
    };
    inherit (app) pname;
    inherit (nixpkgs) legacyPackages lib;
    inherit (lib.attrsets) genAttrs;
    inherit (lib.lists) any optionals;
    inherit (lib.meta) getExe;
    inherit (lib.sources) cleanSourceWith;
    inherit (lib.strings) hasPrefix optionalString removePrefix;

    # Call `fn` for every supported system. It receives all of `pkgs` plus the
    # shared extras below, so each output names only what it uses.
    forAllSystems = fn:
      genAttrs [
        "x86_64-linux"
        "aarch64-linux"
        # "x86_64-darwin"
        "aarch64-darwin"
      ] (system: let
        pkgs = legacyPackages.${system};
        fmt = (treefmt.lib.evalModule pkgs treefmtConfig).config.build;
      in
        fn (pkgs
          // {
            inherit fmt;
            # treefmt without its cache, which can skip files that need formatting.
            treefmtFresh = pkgs.writeShellScriptBin "treefmt" ''
              exec ${getExe fmt.wrapper} --no-cache "$@"
            '';
            inherit (pkgs.stdenv) mkDerivation;
            inherit (pkgs.stdenv.hostPlatform) isLinux;
            inherit pkgs system;
            nodejs = pkgs.nodejs_26;
            pnpm = pkgs.pnpm_12;
          }));

    #? Formatter configuration for `nix fmt`, the dev shell and `nix flake check`.
    treefmtConfig = {
      projectRootFile = "flake.nix";

      programs = {
        alejandra.enable = true; #? Nix
        biome = {
          enable = true; #? TS, JS, JSON, CSS, HTML, Markdown, YAML
          formatCommand = "format";
          settings = {
            css.parser.tailwindDirectives = true;
            html.formatter.enabled = true;
          };
        };
        shellcheck.enable = true; #? shell scripts, .envrc
        shfmt.enable = true; #? shell scripts, .envrc
        sql-formatter = {
          enable = true; #? SQL
          dialect = "postgresql"; #? for supabase
        };
        tombi.enable = true; # TOML
      };

      #? Generated files that should be left alone.
      settings = {
        global.excludes = [
          "pnpm-lock.yaml"
          "next-env.d.ts"
        ];
        formatter = {
          biome.includes = ["*.html" "*.md" "*.yaml" "*.yml"];
          shellcheck.options = ["--enable=all"]; #? strict: all optional checks
        };
      };
    };
  in {
    packages = forAllSystems (
      {
        fetchPnpmDeps,
        mkDerivation,
        nodejs,
        pnpm,
        pnpmConfigHook,
        system,
        ...
      }: let
        #? Project source without local build artefacts / state.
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
        #? Checkout revision embedded in the footer build tag (see
        #? src/lib/build-info.ts). shortRev is absent on dirty trees.
        rev = self.shortRev or (self.rev or "unknown");
      in {
        "${pname}" = mkDerivation {
          inherit pname src pnpm;

          version = "1.0.0";

          # All pnpm dependencies, fetched hermetically from pnpm-lock.yaml.
          # After changing dependencies in the lockfile, rebuild once and copy
          # the "got:" hash from the mismatch error into the line below.
          pnpmDeps = fetchPnpmDeps {
            inherit pname src pnpm;
            fetcherVersion = 5;
            hash = "sha256-X+Iz63SvePStNsSScz4jl/qDNw7E0GWfHNWKNmQww1c=";
            # Keep the fetcher's memory bounded: `pnpm install --force` holds
            # many tarballs in memory at once and OOMs on small builders.
            # pnpm 12 removed --fetch-retries; keep only the concurrency bound.
            pnpmInstallFlags = [
              "--network-concurrency=1"
            ];
            NODE_OPTIONS = "--max-old-space-size=512";
            # pnpm 12's minimumReleaseAge policy rejects packages published
            # within the last day, which breaks fetching a fresh lockfile.
            # The lockfile contents are pinned by integrity hashes; trust it.
            pnpm_config_trust_lockfile = "true";
            pnpm_config_minimum_release_age = "0";
          };

          nativeBuildInputs = [
            nodejs
            pnpm
            #? Runs `pnpm install --offline --frozen-lockfile` from the
            #? prefetched store during the configure phase (needs `pnpmDeps`).
            pnpmConfigHook
          ];

          # Next standalone tracing copies whatever it needs; keep native
          # binaries (SWC/sharp) untouched.
          dontStrip = true;

          buildPhase = ''
            runHook preBuild

            #? next.config.ts turns this into `output: "standalone"`.
            NEXT_OUTPUT_STANDALONE=1
            NEXT_TELEMETRY_DISABLED=1
            NEXT_PUBLIC_GIT_REV="${rev}"
            export NEXT_OUTPUT_STANDALONE NEXT_PUBLIC_GIT_REV NEXT_TELEMETRY_DISABLED

            pnpm build
            runHook postBuild
          '';

          installPhase = let
            out = "$out/bin/${pname}";
          in ''
            runHook preInstall

            mkdir -p $out/.next $out/bin
            cp -r .next/standalone/. $out/
            cp -r .next/static $out/.next/static
            cp -r public $out/public

            cat > ${out} <<'EOF'
            #!/bin/sh
            exec ${getExe nodejs} ${placeholder "out"}/server.js "$@"
            EOF
            chmod +x ${out}

            runHook postInstall
          '';

          meta = {inherit (app) description mainProgram;};
        };

        default = self.packages.${system}.${pname};
      }
    );

    apps = forAllSystems ({system, ...}: {
      default = {
        type = "app";
        inherit (app) meta;
        program = app.programFor system;
      };
    });

    devShells = forAllSystems (
      {
        chromium,
        gh,
        git,
        gum,
        isLinux,
        mkShell,
        nodejs,
        openssh,
        pnpm,
        treefmtFresh,
        ...
      }: {
        default = mkShell {
          packages =
            [gh git gum nodejs openssh pnpm treefmtFresh]
            ++ optionals isLinux [chromium];

          # Point Playwright at the Nix Chromium (linux dev shell only).
          PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = optionalString isLinux (getExe chromium);
          NEXT_TELEMETRY_DISABLED = "1";

          shellHook = ''
            title=$(gum style --bold --foreground 212 "${app.name} Dev Environment")
            versions=$(gum style --faint "Node $(node --version) · pnpm $(pnpm --version)")

            row() {
              printf '%s  %s' \
                "$(gum style --bold --foreground 114 --width 14 "$1")" \
                "$2"
            }

            commands=$(gum join --vertical \
              "$(row "pnpm install" "install JavaScript dependencies")" \
              "$(row "pnpm dev" "start the dev server on http://localhost:${app.port}")" \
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
    formatter = forAllSystems ({treefmtFresh, ...}: treefmtFresh);

    #? `nix flake check` fails on unformatted files or lint errors.
    checks = forAllSystems ({
      biome,
      fmt,
      runCommand,
      ...
    }: {
      formatting = fmt.check self;
      lint = runCommand "biome-lint" {nativeBuildInputs = [biome];} ''
        cd ${self}
        biome lint
        touch $out
      '';
    });
  };
}
