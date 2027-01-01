{
  lib,
  pkgs ? lib.pkgs,
  self,
  src ? ../../.,
}: let
  inherit (lib.attrsets) getAttrFromPath optionalAttrs;
  inherit (lib.lists) any take;
  inherit (lib.meta) getExe;
  inherit (lib.sources) cleanSourceWith;
  inherit (lib.strings) hasPrefix removePrefix;
  inherit (lib.versions) splitVersion;

  inherit (lib) projectConfig;
  config = projectConfig;
  inherit (config) application;
  toolchain = config.toolchain.next;
  nodeEnabled = toolchain.node.enable or true;
  pnpmEnabled = toolchain.pnpm.enable or true;
  inherit (toolchain) version;
  packageJson = builtins.fromJSON (builtins.readFile (src + "/src/next/package.json"));

  validateVersion = name: required: package: let
    expected = splitVersion required;
    actual = package.version or (throw "${name} package has no version");
  in
    if take (builtins.length expected) (splitVersion actual) == expected
    then package
    else throw "Expected ${name} ${required}, got ${actual}";

  major = version: builtins.head (splitVersion version);
  nodejs = validateVersion "Node.js" toolchain.node.version (
    getAttrFromPath ["nodejs_${major toolchain.node.version}"] pkgs
  );
  pnpm = let
    required = toolchain.pnpm.version;
    package = getAttrFromPath ["pnpm_${major required}"] pkgs;
  in
    if (packageJson.packageManager or null) != "pnpm@${required}"
    then throw "package.json packageManager must match pnpm@${required} from .app.toml"
    else validateVersion "pnpm" required package;

  source = cleanSourceWith {
    inherit src;
    filter = path: _type: let
      relative = removePrefix (toString src) (toString path);
      excluded = ["node_modules" "src/next/node_modules" ".next" "src/next/.next" ".git" "test-results" "playwright-report" "coverage" ".direnv" "result" ".np-bin" ".nix-portable" "target" "src/rust/target" "src/rust/target-previous"];
    in
      !(any (name: relative == "/${name}" || hasPrefix "/${name}/" relative) excluded);
  };

  pname = application.slug;
  revision = self.shortRev or (self.rev or "unknown");
  package = pkgs.stdenv.mkDerivation {
    inherit pname pnpm version;
    src = source;

    pnpmDeps = pkgs.fetchPnpmDeps {
      inherit pname pnpm version;
      src = source;
      fetcherVersion = 5;
      pnpmRoot = "src/next";
      hash = "sha256-ij+15j0vPbuaAuV1lWUJ3gzJjn2Ox3qPuiLNafZ7CMM=";
      pnpmInstallFlags = ["--network-concurrency=1"];
      NODE_OPTIONS = "--max-old-space-size=512";
      pnpm_config_trust_lockfile = "true";
      pnpm_config_minimum_release_age = "0";
    };

    pnpmRoot = "src/next";
    nativeBuildInputs = [nodejs pnpm pkgs.pnpmConfigHook];
    dontStrip = true;
    NEXT_OUTPUT_STANDALONE = "1";
    NEXT_TELEMETRY_DISABLED = "1";
    NEXT_PUBLIC_GIT_REV = revision;

    buildPhase = ''
      runHook preBuild
      pnpm --dir src/next build
      runHook postBuild
    '';

    installPhase = ''
      runHook preInstall
      mkdir -p "$out/bin"
      cp -r src/next/.next/standalone/. "$out/"
      cp -r src/next/.next/static "$out/src/next/.next/static"
      cp -r src/next/public "$out/src/next/public"
      cat > "$out/bin/${pname}" <<EOF
      #!${pkgs.runtimeShell}
      exec ${getExe nodejs} "$out/src/next/server.js" "\$@"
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
  // optionalAttrs nodeEnabled {inherit nodejs;}
  // optionalAttrs pnpmEnabled {inherit pnpm;}
  // optionalAttrs (nodeEnabled && pnpmEnabled) {
    packages = {
      next = package;
      default = package;
    };
    apps = let
      next = {
        type = "app";
        program = getExe package;
      };
    in {
      inherit next;
      default = next;
    };
  }
