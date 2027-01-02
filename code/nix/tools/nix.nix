{
  lib,
  pkgs,
  config,
  configFile,
  toolchain,
}: let
  mod = "nix";
  inherit (config) application;
  inherit (lib.attrsets) attrNames attrValues filterAttrs mapAttrsToList optionalAttrs isAttrs;
  inherit (lib.derivations) pkgsFrom;
  inherit (lib.lists) any filter foldl' concatMap genList groupBy optionals sort;
  inherit (lib.meta) getExe;
  inherit (lib.strings) asPath concatStringsSep optionalString print stringLength substring toUpper;
  inherit (lib.trivial) max;
  inherit (lib.trivial) writeTextFile;
  inherit (pkgs.stdenv.hostPlatform) isLinux;
  configured = config.toolchain;
  shell.packages = pkgsFrom {
    inherit pkgs;
    inputs = {};
    required = true;
    exclude = optionals (!(enabled ? git)) ["git"];
    sources =
      {
        gum = null;
        git = null;
      }
      // optionalAttrs (enabled ? git) {
        gh = null;
        gitui = null;
        onefetch = null;
        openssh = null;
        tokei = null;
      }
      // optionalAttrs (isLinux && toolchain ? typescript) {chromium = null;};
  };

  enabled = filterAttrs (_: value: value.enable or true) configured;

  toolingFor = names: let
    flatten = tool: category: prefix: commands:
      concatMap (name: let
        value = commands.${name};
        alias =
          if prefix == ""
          then name
          else "${prefix}.${name}";
        children = filterAttrs (_: isAttrs) value;
      in
        optionals (value ? cmd) [
          (value
            // {
              inherit category;
              alias = "${tool}.${alias}";
            })
        ]
        ++ flatten tool category alias children)
      (attrNames commands);
    commands =
      concatMap (tool:
        concatMap (category:
          flatten tool category "" configured.${tool}.commands.${category})
        (attrNames (configured.${tool}.commands or {})))
      names;
  in
    mapAttrsToList (category: entries: {
      domain =
        (toUpper (substring 0 1 category))
        + (substring 1 (stringLength category) category);
      commands = entries;
    }) (groupBy (command: command.category) commands);

  aliasesFor = tooling:
    concatMap ({
      alias,
      aliases ? [],
      cmd,
      after ? null,
      root ? false,
      ...
    }:
      map (name:
        writeTextFile {
          name = "dev-alias";
          destination = asPath ["/bin" name];
          executable = true;
          text = ''
            #!${pkgs.runtimeShell}
            ${optionalString root ''cd "$(${getExe shell.packages.records.git.package} rev-parse --show-toplevel)" || exit 1''}
            ${cmd} "$@"${optionalString (after != null) " && ${after}"}
          '';
        }) ([alias] ++ aliases))
    (concatMap (group: group.commands) tooling);

  row = width: name: description: let
    padding = concatStringsSep "" (genList (_: " ") (width - stringLength name + 2));
  in ''"$(printf '%s%s%s' ${print.bold "114" name} "${padding}" ${print.faint "" description})"'';

  section = width: {
    domain,
    commands,
  }: let
    entries =
      optionals (domain == "Environment") [
        {
          name = ".menu";
          help = "show commands";
        }
        {
          name = ".info";
          help = "show commands, status and repository information";
        }
      ]
      ++ concatMap (entry:
        map (name: {
          inherit name;
          inherit (entry) help;
        }) ([entry.alias] ++ (entry.aliases or [])))
      commands;
  in
    ["\"\"" (print.h2 domain)]
    ++ map (entry: row width entry.name entry.help) (sort (left: right: left.name < right.name) entries);

  shell.hookFor = tooling: let
    names =
      [".menu" ".info"]
      ++ concatMap (group:
        concatMap (entry: [entry.alias] ++ (entry.aliases or [])) group.commands)
      tooling;
    width = foldl' (longest: name: max longest (stringLength name)) 0 names;
    sections =
      tooling
      ++ optionals (!(any (group: group.domain == "Environment") tooling)) [
        {
          domain = "Environment";
          commands = [];
        }
      ];
  in
    print.box (
      [
        (print.h1 "${application.name} Dev Environment")
      ]
      ++ concatMap (section width) (sort (left: right: left.domain < right.domain) sections)
      ++ ["\"\"" (print.faint "" "Refer to configuration/${builtins.baseNameOf configFile} for details.")]
    );

  shell.env =
    optionalAttrs (toolchain ? next) {NEXT_TELEMETRY_DISABLED = "1";}
    // (toolchain.supabase.env or {})
    // optionalAttrs (isLinux && toolchain ? typescript) {
      PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = getExe shell.packages.records.chromium.package;
    };

  shell.make = includeRust: let
    names = filter (name: includeRust || name != "rust") (attrNames enabled);
    tooling = toolingFor names;
    menu = pkgs.writeShellScriptBin ".menu" (shell.hookFor tooling);
    info = pkgs.writeShellScriptBin ".info" ''
      ${getExe menu}
      ${optionalString (enabled ? git) ''
        git.status
        git.info
      ''}
    '';
  in
    pkgs.mkShell {
      packages =
        shell.packages.packages
        ++ [menu info]
        ++ optionals (toolchain ? typescript && toolchain.typescript ? nodejs) [toolchain.typescript.nodejs]
        ++ optionals (toolchain ? typescript && toolchain.typescript ? pnpm) [toolchain.typescript.pnpm]
        ++ attrValues (toolchain.treefmt.packages or {})
        ++ attrValues (toolchain.python.packages or {})
        ++ attrValues (toolchain.supabase.packages or {})
        ++ aliasesFor tooling;

      inputsFrom = optionals (includeRust && toolchain ? rust) [toolchain.rust.shell];
      env = shell.env // optionalAttrs (includeRust && toolchain ? rust) toolchain.rust.env;
      shellHook = shell.hookFor tooling;
    };
  core = shell.make false;
  rust = shell.make true;
in {
  devShells = let
    default =
      if toolchain ? rust
      then rust
      else core;
  in
    {
      inherit core default;
      "${mod}" = default;
    }
    // optionalAttrs (toolchain ? rust) {inherit rust;};
}
