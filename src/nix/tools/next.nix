{
  config,
  pkgs,
  __,
  revision,
  paths,
}: let
  inherit (__.attrsets) optionalAttrs;
  inherit (__.derivations) pkgsFrom;
  inherit (__.lists) any head length take;
  inherit (__.meta) getExe;
  inherit (__.sources) cleanSourceWith;
  inherit (__.strings) hasPrefix removePrefix;
  inherit (__.versions) splitVersion;
  inherit (__.trivial) importJSON mkDerivation runtimeShell;
  inherit (config) application;

  home = paths.code.next or {};
  src = home.root;
  toolchain = config.toolchain.next;
  inherit (toolchain) version;

  packageJson = importJSON (home.package or {});

  validateVersion = name: required: package: let
    expected = splitVersion required;
    actual = package.version or (throw "${name} package has no version");
  in
    if take (length expected) (splitVersion actual) == expected
    then package
    else throw "Expected ${name} ${required}, got ${actual}";

  major = version: head (splitVersion version);
  resolved = pkgsFrom {
    inherit pkgs;
    inputs = {};
    required = true;
    sources = {
      nodejs.target = "nodejs_${major toolchain.node.version}";
      pnpm.target = "pnpm_${major toolchain.pnpm.version}";
    };
  };
  node = {
    enable = toolchain.node.enable or true;
    package = validateVersion "Node.js" toolchain.node.version resolved.records.nodejs.package;
  };
  pnpm = {
    enable = toolchain.pnpm.enable or true;
    package = let
      required = toolchain.pnpm.version;
      inherit (resolved.records.pnpm) package;
    in
      if (packageJson.packageManager or null) != "pnpm@${required}"
      then throw "package.json packageManager must match pnpm@${required} from .app.toml"
      else validateVersion "pnpm" required package;
  };

  source =
    cleanSourceWith {
      inherit src;
      filter = path: _type: let
        relative = removePrefix (toString src) (toString path);
        excluded = ["node_modules" "src/next/node_modules" ".next" "src/next/.next" ".git" "test-results" "playwright-report" "coverage" ".direnv" "result" ".np-bin" ".nix-portable" "target" "src/rust/target" "src/rust/target-previous"];
      in
        !(any (name: relative == "/${name}" || hasPrefix "/${name}/" relative) excluded);
    };

  pname = application.slug;
  package = mkDerivation {
    inherit pname version;
    pnpm = pnpm.package;
    src = source;

    pnpmDeps = pkgs.fetchPnpmDeps {
      inherit pname version;
      pnpm = pnpm.package;
      src = source;
      fetcherVersion = 5;
      pnpmRoot = src;
      hash = "sha256-ij+15j0vPbuaAuV1lWUJ3gzJjn2Ox3qPuiLNafZ7CMM=";
      pnpmInstallFlags = ["--network-concurrency=1"];
      NODE_OPTIONS = "--max-old-space-size=512";
      pnpm_config_trust_lockfile = "true";
      pnpm_config_minimum_release_age = "0";
    };

    pnpmRoot = src;
    nativeBuildInputs = [node.package pnpm.package pkgs.pnpmConfigHook];
    dontStrip = true;
    NEXT_OUTPUT_STANDALONE = "1";
    NEXT_TELEMETRY_DISABLED = "1";
    NEXT_PUBLIC_GIT_REV = revision;

    buildPhase = ''
      runHook preBuild
      pnpm --dir ${src} build
      runHook postBuild
    '';

    installPhase = ''
      runHook preInstall
      mkdir -p "$out/bin"
      cp -r ${src}/.next/standalone/. "$out/"
      cp -r ${src}/.next/static "$out/${src}/.next/static"
      cp -r ${src}/public "$out/${src}/public"
      cat > "$out/bin/${pname}" <<EOF
      #!${runtimeShell}
      exec ${getExe node.package} "$out/${src}/server.js" "\$@"
      EOF
      chmod +x "$out/bin/${pname}"
      runHook postInstall
    '';

    meta = {
      inherit (application) description;
      mainProgram = pname;
    };
  };
in
  {
    inherit config;
  }
  // optionalAttrs node.enable {nodejs = node.package;}
  // optionalAttrs pnpm.enable {pnpm = pnpm.package;}
  // optionalAttrs (node.enable && pnpm.enable) {
    packages = {
      next = package;
      default = package;
    };
    apps = let
      next = {
        type = "app";
        program = getExe package;
        meta = {inherit (application) description;};
      };
    in {
      inherit next;
      default = next;
    };
  }
