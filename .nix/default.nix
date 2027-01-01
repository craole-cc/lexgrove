{
  lib,
  pkgs,
  toolkit,
}: let
  inherit (lib.attrsets) attrNames attrValues filterAttrs isEnabledToolkit mapAttrsToList optionalAttrs;
  inherit (lib.lists) concatMap groupBy optionals;
  inherit (lib.strings) asPath optionalString print toUpper;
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
            ${cmd} "$@"
          '';
        }) ([alias] ++ aliases))
    (concatMap (group: group.commands) tooling);

  row = name: description: ''"$(printf '%s  %s' ${print.bold "114" name} ${print.faint "" description})"'';

  section = {
    domain,
    commands,
  }:
    ["\"\"" (print.h2 domain)]
    ++ optionals (domain == "Environment") [
      (row ".menu" "show commands")
      (row ".info" "show commands, status and repository information")
    ]
    ++ concatMap (entry:
      [(row entry.alias entry.help)]
      ++ map (alias: row alias entry.help) (entry.aliases or []))
    commands;

  shellHookFor = tooling:
    print.box (
      [
        (print.h1 "${application.name} Dev Environment")
      ]
      ++ concatMap section tooling
      ++ optionals (!(builtins.any (group: group.domain == "Environment") tooling)) (section {
        domain = "Environment";
        commands = [];
      })
      ++ ["\"\"" (print.faint "" "Toolchain commands are defined in config.toml under toolchain.<name>.commands.")]
    );

  shellEnv =
    optionalAttrs (toolkit ? next) {NEXT_TELEMETRY_DISABLED = "1";}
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
