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
        pkgs = import inputs.nixpkgs {
          inherit system;
          overlays = [inputs.rust.overlays.default];
        };
        lib = import ./src/nix/lib.nix {
          config = importTOML ./config.toml;
          inherit pkgs;
        };
        inherit (lib.attrsets) collectAttrs mkToolkits;
        inherit (pkgs.lib.trivial) importTOML;

        toolchain =
          mkToolkits {
            inherit inputs lib pkgs self system;
            overrides.treefmt.source = inputs.treefmt;
          } {
            default = ./src/nix;
            next = ./src/nix/next.nix;
            rust = ./src/nix/rust.nix;
            treefmt = ./src/nix/treefmt.nix;
            python = ./src/nix/python.nix;
            supabase = ./src/nix/supabase.nix;
          };
      in {
        apps = collectAttrs "apps" toolchain;
        checks = collectAttrs "checks" toolchain;
        formatter = toolchain.treefmt.formatter or pkgs.alejandra;
        packages = collectAttrs "packages" toolchain;
        inherit (toolchain.default) devShells;
      }
    );

  /*
  outputss = {self, ...} @ inputs: let
    inherit (inputs.nixpkgs) legacyPackages lib;
    inherit (lib.attrsets) attrValues genAttrs;
    inherit (lib.lists) any concatMap foldl' optionals;
    inherit (lib.meta) getExe;
    inherit (lib.modules) mkForce;
    inherit (lib.sources) cleanSourceWith;
    inherit (lib.strings) concatStringsSep hasPrefix optionalString removePrefix stringLength;
    inherit (lib.trivial) max;

    app = {
      name = "Lexgrove";
      pname = "lexgrove";
      mainProgram = app.pname;
      bin = "$out/bin/${app.pname}";
      description = "${app.name}: vocabulary & phrasal-verb learning web app";
      meta.description = "Run the ${app.name} web app";
      host = "http://localhost";
      port = "3000";
      url = concatStringsSep "" (with app; [host ":" port]);
      version = "0.1.0";
    };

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
        inherit (pkgs) runCommand writeShellScriptBin;
        inherit (pkgs.stdenv.hostPlatform) isLinux;
        inherit (pkgs.stdenv) mkDerivation;
        inherit system;
        nodejs = pkgs.nodejs_26;
        pnpm = pkgs.pnpm_12;

        bins = {
          git = getExe pkgs.git;
          nodejs = getExe nodejs;
          program = getExe self.packages.${system}.default;
        };

        treefmt = let
          config = {
            projectRootFile = "flake.nix";

            programs = {
              alejandra.enable = true; #? Nix
              biome = {
                enable = true; #? TS, JS, JSON, CSS, HTML, Markdown, YAML
                formatCommand = "format";
              };
              rustfmt.enable = true; #? Rust (scripts)
              shellcheck.enable = true; #? shell scripts, .envrc
              shfmt.enable = true; #? shell scripts, .envrc
              sql-formatter = {
                enable = true; #? SQL
                dialect = "postgresql"; #? for supabase
              };
              tombi.enable = true; #? TOML
            };

            #? Generated files that should be left alone.
            settings = {
              global.excludes = [
                "pnpm-lock.yaml"
                "*.lock"
                "target/**"
                "next-env.d.ts"
                #? Layer-separation generated artifacts are byte-compared
                #? by generator --check freshness; never format-write them.
                "src/common/styles/generated.css"
                "src/common/content/generated/types.ts"
                "src/common/content/generated/collections.ts"
                "src/common/content/generated/index.ts"
                "src/common/styles/generated-accents.ts"
                "src/common/styles/generated-colors.ts"
                #? Generated catalogue seed (byte-compared by content --check).
                "database/generated-seed.sql"
              ];
              formatter = {
                biome = {
                  includes = ["*.html" "*.md" "*.yaml" "*.yml"];
                  options = mkForce ["format" "--write" "--no-errors-on-unmatched"];
                };
                shellcheck.options = ["--enable=all"];
              };
            };
          };
          eval = (inputs.treefmt.lib.evalModule pkgs config).config.build;
          wrapper = getExe eval.wrapper;
          inherit (eval) programs;

          checks = {
            formatting = eval.check self;
            lint = runCommand "biome-lint" {nativeBuildInputs = [programs.biome];} ''
              cd ${self}
              biome lint
              touch $out
            '';
          };

          formatter = writeShellScriptBin "treefmt" ''
            #> Prevent risk of files getting skipped.
            exec ${wrapper} --no-cache "$@"
          '';

          packages = [eval.wrapper] ++ attrValues programs;
        in
          eval // {inherit checks formatter packages programs;};

        packages =
          (with pkgs; [cargo clippy gh git gitui gum nodejs onefetch openssh pnpm rust-analyzer rustc tokei])
          ++ treefmt.packages
          ++ optionals isLinux [pkgs.chromium];

        env = {
          #> Point Playwright at the Nix Chromium (linux dev shell only).
          PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = optionalString isLinux (getExe pkgs.chromium);
          NEXT_TELEMETRY_DISABLED = "1";
        };
      in
        fn (pkgs
          // {
            inherit bins env treefmt packages;
            inherit (treefmt) checks formatter;
            inherit mkDerivation nodejs pnpm isLinux system;
          }));
  in {
    packages = forAllSystems (
      {
        bins,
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
              "src/next/.next"
              ".git"
              "test-results"
              "playwright-report"
              "coverage"
              ".direnv"
              "result"
              ".np-bin"
              ".nix-portable"
              "target"
            ];
          in
            !any (name: hasPrefix "/${name}" rel) excluded;
        };
        #? Checkout revision embedded in the footer build tag (see
        #? src/lib/build-info.ts). shortRev is absent on dirty trees.
        rev = self.shortRev or (self.rev or "unknown");
        inherit (app) pname version;
      in {
        "${pname}" = mkDerivation {
          inherit pname pnpm src version;

          # All pnpm dependencies, fetched hermetically from pnpm-lock.yaml.
          # After changing dependencies in the lockfile, rebuild once and copy
          # the "got:" hash from the mismatch error into the line below.
          pnpmDeps = fetchPnpmDeps {
            inherit pname src pnpm;
            fetcherVersion = 5;
            hash = "sha256-ij+15j0vPbuaAuV1lWUJ3gzJjn2Ox3qPuiLNafZ7CMM=";
            # Keep the fetcher's memory bounded: `pnpm install --force` holds
            # many tarballs in memory at once and OOMs on small builders.
            # pnpm 12 removed --fetch-retries; keep only the concurrency bound.
            pnpmInstallFlags = ["--network-concurrency=1"];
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

            mkdir -p $out/bin
            cp -r src/next/.next/standalone/. $out/
            cp -r src/next/.next/static $out/src/next/.next/static
            cp -r src/next/public $out/src/next/public

            cat > ${out} <<'EOF'
            #!/bin/sh
            exec ${bins.nodejs} ${placeholder "out"}/src/next/server.js "$@"
            EOF
            chmod +x ${out}

            runHook postInstall
          '';

          meta = {inherit (app) description mainProgram;};
        };

        default = self.packages.${system}.${pname};
      }
    );

    apps = forAllSystems ({bins, ...}: {
      default = {
        type = "app";
        inherit (app) meta;
        inherit (bins) program;
      };
    });

    devShells = forAllSystems (
      {
        env,
        mkShell,
        packages,
        bins,
        runtimeShell,
        writeTextFile,
        ...
      }: let
        #? Each command gets a `.<alias>` shortcut and a row under its domain.
        tooling = [
          {
            domain = "App";
            commands = [
              {
                alias = "dev";
                cmd = "pnpm dev";
                help = "start the Next.js dev server on ${app.url}";
              }
              {
                alias = "install";
                cmd = "pnpm install";
                help = "install JavaScript dependencies";
              }
              {
                alias = "seed";
                cmd = "pnpm db:seed";
                help = "apply generated generated-seed.sql to Postgres (needs DATABASE_URL)";
              }
            ];
          }
          {
            domain = "Quality";
            commands = [
              {
                alias = "fmt";
                cmd = "nix fmt";
                help = "format the project tree";
              }
              {
                alias = "lint";
                cmd = "nix flake check";
                help = "check formatting and lint errors";
              }
              {
                alias = "test";
                cmd = "pnpm test";
                help = "test the Next.js workspace";
              }
              {
                alias = "e2e";
                cmd = "pnpm test:e2e";
                help = "test end-to-end with Playwright";
              }
            ];
          }
          {
            domain = "Workflow";
            commands = [
              {
                alias = "stage";
                cmd = "sync staging + serve app";
                scriptFile = "scripts/stage.sh";
                help = "switch to staging, fast-forward, and serve the default app (--no-serve to skip)";
              }
              {
                alias = "deploy";
                cmd = "promote staging → main";
                scriptFile = "scripts/deploy.sh";
                help = "gate staging, then fast-forward main to it (CI deploys main)";
              }
            ];
          }
          {
            domain = "Environment";
            commands = [
              {
                alias = "git";
                cmd = "gitui";
                help = "open gitui to commit and push";
              }
              {
                alias = "info";
                cmd = "onefetch --config onefetch.jsonc; tokei";
                help = "show repository and code stats";
              }
              {
                alias = "pull";
                cmd = "git pull --ff-only";
                help = "pull in remote changes";
              }
              {
                alias = "reload";
                cmd = "direnv reload";
                help = "reload the flake";
              }
              {
                alias = "status";
                cmd = "git fetch origin; git status --short";
                help = "pull in remote changes";
              }
            ];
          }
        ];

        #? Flat list, for the aliases and column width.
        commands = concatMap (kit: kit.commands) tooling;

        #? The derivation name stays fixed, since `:` isn't valid in store names.
        aliases = let
          mkAlias = {
            alias,
            cmd,
            scriptFile ? null,
            ...
          }: let
            body =
              if scriptFile == null
              then "${cmd} \"$@\""
              else ''
                root=$(${bins.git} rev-parse --show-toplevel) || exit 1
                exec ${runtimeShell} "$root/${scriptFile}" "$@"
              '';
          in
            writeTextFile {
              name = "dev-alias";
              destination = "/bin/.${alias}";
              executable = true;
              text = ''
                #!${runtimeShell}
                ${body}
              '';
            };
        in
          map mkAlias commands;

        #? Terminal helpers that generate gum shell code.
        print = rec {
          #? Forces colour, which gum otherwise drops inside `$(...)`.
          gum = args: "CLICOLOR_FORCE=1 gum ${args}";

          blank = ''""'';
          style = flags: text: ''"$(${gum ''style ${flags} "${text}"''})"'';
          faint = flags: style "--foreground 244 ${flags}";
          bold = flags: style "--bold --foreground ${flags}";
          h1 = bold ''16 --background 212 --padding "0 1"'';
          h2 = bold "75 --underline";
          join = items: ''"$(${gum "join --vertical ${concatStringsSep " " items}"})"'';

          box = items:
            gum ''
              style \
              --border rounded \
              --border-foreground 212 \
              --padding "0 2" \
              ${concatStringsSep " " items}
            '';

          section = {
            domain,
            commands,
          }:
            [blank (h2 domain)] ++ map row commands;

          #? Longest alias + command pair, used to line up the descriptions.
          widest = foldl' max 0 (
            map (ctx: stringLength "${ctx.alias}${ctx.cmd}") commands
          );
          row = {
            cmd,
            alias,
            help,
            ...
          }: ''
            "$(printf '%s %s %s' ${
              bold "114" ".${alias}"
            } ${
              faint "--width ${toString (widest - stringLength alias + 2)}" "(${cmd})"
            } "${help}")"'';
        };

        default = mkShell {
          inherit env;
          packages = packages ++ aliases;
          shellHook = ''${print.box ([
                (print.h1 "${app.name} Dev Environment")
                (print.faint "" "node $(node --version) · pnpm $(pnpm --version)")
              ]
              ++ concatMap print.section tooling)}'';
        };
      in {inherit default;}
    );

    #? `nix fmt`
    formatter = forAllSystems ({formatter, ...}: formatter);

    #? `nix flake check` fails on unformatted files or lint errors.
    checks = forAllSystems ({checks, ...}: checks);
  };*
  */
}
