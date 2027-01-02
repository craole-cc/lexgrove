{
  config,
  configFile,
  pkgs,
  lib,
  revision,
  paths,
}: let
  lang = "typescript";
  framework = "next";
  inherit (lib.attrsets) optionalAttrs;
  inherit (lib.derivations) pkgsFrom;
  inherit (lib.lists) any head length take;
  inherit (lib.meta) getExe;
  inherit (lib.sources) cleanSourceWith;
  inherit (lib.strings) hasPrefix removePrefix;
  inherit (lib.versions) splitVersion;
  inherit (lib.trivial) importJSON mkDerivation runtimeShell;
  inherit (config) application;

  home = paths.code.${lang}.${framework} or {};
  src = home.root;
  toolchain = config.toolchain.${lang}.${framework};
  inherit (toolchain) version;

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
      pnpm.target = pnpm.target;
    };
  };
  node = {
    enable = toolchain.node.enable or true;
    package = validateVersion "Node.js" toolchain.node.version resolved.records.nodejs.package;
  };
  pnpm = {
    config = toolchain.pnpm;
    enable = pnpm.config.enable or true;
    version = pnpm.config.version;
    target = "pnpm_${major pnpm.version}";
    manifest = importJSON home.package;
    package = let
      inherit (resolved.records.pnpm) package;
    in
      if (pnpm.manifest.packageManager or null) != "pnpm@${pnpm.version}"
      then throw "package.json packageManager must match pnpm@${pnpm.version} from configuration/${builtins.baseNameOf configFile}"
      else validateVersion "pnpm" pnpm.version package;
    root = src;
    dependencies = pkgs.fetchPnpmDeps {
      inherit pname version;
      pnpm = pnpm.package;
      src = source;
      fetcherVersion = 5;
      pnpmRoot = pnpm.root;
      hash = "sha256-ij+15j0vPbuaAuV1lWUJ3gzJjn2Ox3qPuiLNafZ7CMM=";
      pnpmInstallFlags = ["--network-concurrency=1"];
      NODE_OPTIONS = "--max-old-space-size=512";
      pnpm_config_trust_lockfile = "true";
      pnpm_config_minimum_release_age = "0";
    };
    hook = pkgs.pnpmConfigHook;
    build = "pnpm --dir ${pnpm.root} build";
  };

  source = cleanSourceWith {
    inherit src;
    filter = path: _type: let
      relative = removePrefix (toString src) (toString path);
      excluded = ["node_modules" "code/typescript/next/node_modules" ".next" "code/typescript/next/.next" ".git" "test-results" "playwright-report" "coverage" ".direnv" "result" ".np-bin" ".nix-portable" "target" "code/rust/target" "code/rust/target-previous"];
    in
      !(any (name: relative == "/${name}" || hasPrefix "/${name}/" relative) excluded);
  };

  pname = application.slug;
  package = mkDerivation {
    inherit pname version;
    pnpm = pnpm.package;
    src = source;

    pnpmDeps = pnpm.dependencies;
    pnpmRoot = pnpm.root;
    nativeBuildInputs = [node.package pnpm.package pnpm.hook];
    dontStrip = true;
    NEXT_OUTPUT_STANDALONE = "1";
    NEXT_TELEMETRY_DISABLED = "1";
    NEXT_PUBLIC_GIT_REV = revision;

    buildPhase = ''
      runHook preBuild
      ${pnpm.build}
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
  {inherit config;}
  // optionalAttrs node.enable {nodejs = node.package;}
  // optionalAttrs pnpm.enable {pnpm = pnpm.package;}
  // optionalAttrs (toolchain.enable or true) {
    packages = let
      default = package;
    in {
      inherit default;
      ${framework} = default;
    };
    apps = let
      default = {
        type = "app";
        program = getExe package;
        meta = {inherit (application) description;};
      };
    in {
      inherit default;
      ${framework} = default;
    };
  }
