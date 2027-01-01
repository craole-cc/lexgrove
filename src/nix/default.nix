{
  lib,
  pkgs,
  toolkit,
}: let
  inherit (lib.attrsets) attrNames attrValues filterAttrs isEnabledToolkit mapAttrsToList optionalAttrs;
  inherit (lib.lists) concatMap groupBy optionals;
  inherit (lib.strings) asPath concatStringsSep optionalString print toUpper;
  inherit (lib.trivial) max;
  inherit (lib.meta) getExe;
  inherit (pkgs.stdenv.hostPlatform) isLinux;

  inherit (lib) projectConfig;
  config = projectConfig;
  inherit (config) application;

  enabled = filterAttrs (name: _: isEnabledToolkit name) config.toolchain;

  toolingFor = names: let
    commands =
      concatMap (toolchain:
        concatMap (category:
          mapAttrsToList (alias: command:
            command
            // {
              inherit category;
              alias = "${toolchain}.${alias}";
            })
          config.toolchain.${toolchain}.commands.${category})
        (attrNames (config.toolchain.${toolchain}.commands or {})))
      names;
  in
    mapAttrsToList (category: entries: {
      domain = (toUpper (builtins.substring 0 1 category)) + (builtins.substring 1 (builtins.stringLength category) category);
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
        pkgs.writeTextFile {
          name = "dev-alias";
          destination = asPath ["/bin" name];
          executable = true;
          text = ''
            #!${pkgs.runtimeShell}
            ${optionalString root ''cd "$(${getExe pkgs.git} rev-parse --show-toplevel)" || exit 1''}
            ${cmd} "$@"${optionalString (after != null) " && ${after}"}
          '';
        }) ([alias] ++ aliases))
    (concatMap (group: group.commands) tooling);

  row = width: name: description: let
    padding = concatStringsSep "" (builtins.genList (_: " ") (width - builtins.stringLength name + 2));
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
    ++ map (entry: row width entry.name entry.help) (builtins.sort (left: right: left.name < right.name) entries);

  shellHookFor = tooling: let
    names =
      [".menu" ".info"]
      ++ concatMap (group:
        concatMap (entry: [entry.alias] ++ (entry.aliases or [])) group.commands)
      tooling;
    width = builtins.foldl' (longest: name: max longest (builtins.stringLength name)) 0 names;
    sections =
      tooling
      ++ optionals (!(builtins.any (group: group.domain == "Environment") tooling)) [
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
      ++ concatMap (section width) (builtins.sort (left: right: left.domain < right.domain) sections)
      ++ ["\"\"" (print.faint "" "Refer to config.toml for details.")]
    );

  shellEnv =
    optionalAttrs (toolkit ? next) {NEXT_TELEMETRY_DISABLED = "1";}
    // (toolkit.supabase.env or {})
    // optionalAttrs (isLinux && toolkit ? next) {
      PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = getExe pkgs.chromium;
    };

  mkDevShell = includeRust: let
    names = builtins.filter (name: includeRust || name != "rust") (attrNames enabled);
    tooling = toolingFor names;
    menu = pkgs.writeShellScriptBin ".menu" (shellHookFor tooling);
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
        [pkgs.gum menu info]
        ++ optionals (enabled ? git) (with pkgs; [gh git gitui onefetch openssh tokei])
        ++ optionals (toolkit ? next && toolkit.next ? nodejs) [toolkit.next.nodejs]
        ++ optionals (toolkit ? next && toolkit.next ? pnpm) [toolkit.next.pnpm]
        ++ attrValues (toolkit.treefmt.packages or {})
        ++ attrValues (toolkit.python.packages or {})
        ++ attrValues (toolkit.supabase.packages or {})
        ++ aliasesFor tooling
        ++ optionals (isLinux && toolkit ? next) [pkgs.chromium];

      inputsFrom = optionals (includeRust && toolkit ? rust) [toolkit.rust.shell];
      env = shellEnv // optionalAttrs (includeRust && toolkit ? rust) toolkit.rust.env;
      shellHook = shellHookFor tooling;
    };
  core = mkDevShell false;
  rust = mkDevShell true;
in {
  devShells =
    {
      inherit core;
      default =
        if toolkit ? rust
        then rust
        else core;
    }
    // optionalAttrs (toolkit ? rust) {inherit rust;};
}
