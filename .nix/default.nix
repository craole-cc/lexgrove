{
  lib,
  pkgs,
  toolkit,
}: let
  inherit (lib.attrsets) attrNames attrValues filterAttrs isEnabledToolkit mapAttrsToList optionalAttrs;
  inherit (lib.lists) concatMap optionals;
  inherit (lib.strings) asPath optionalString print toUpper;
  inherit (lib.meta) getExe;
  inherit (pkgs.stdenv.hostPlatform) isLinux;

  inherit (lib) projectConfig;
  config = projectConfig;
  inherit (config) application;

  enabled = filterAttrs (name: _: isEnabledToolkit name) config.toolchain;

  toolingFor = names:
    concatMap (toolchain: let
      groups = config.toolchain.${toolchain}.commands or {};
      prefix = "${toolchain}.";
    in
      mapAttrsToList (name: group: {
        domain = "${prefix}" + (toUpper (builtins.substring 0 1 name)) + (builtins.substring 1 (builtins.stringLength name) name);
        commands = mapAttrsToList (alias: command: command // {alias = "${prefix}${alias}";}) group;
      })
      groups)
    names;

  aliasesFor = tooling:
    map ({
      alias,
      cmd,
      root ? false,
      ...
    }:
      pkgs.writeTextFile {
        name = "dev-alias";
        destination = asPath ["/bin" ".${alias}"];
        executable = true;
        text = ''
          #!${pkgs.runtimeShell}
          ${optionalString root ''cd "$(${getExe pkgs.git} rev-parse --show-toplevel)" || exit 1''}
          ${cmd} "$@"
        '';
      })
    (concatMap (group: group.commands) tooling);

  section = {
    domain,
    commands,
  }:
    ["\"\"" (print.h2 domain)]
    ++ map (entry:
      print.faint "" ".${entry.alias} (${entry.cmd})  ${entry.help}")
    commands;

  shellHookFor = tooling:
    print.box (
      [
        (print.h1 "${application.name} Dev Environment")
      ]
      ++ concatMap section tooling
    );

  shellEnv =
    optionalAttrs (toolkit ? next) {NEXT_TELEMETRY_DISABLED = "1";}
    // optionalAttrs (isLinux && toolkit ? next) {
      PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = getExe pkgs.chromium;
    };

  mkDevShell = includeRust: let
    names = builtins.filter (name: includeRust || name != "rust") (attrNames enabled);
    tooling = toolingFor names;
  in
    pkgs.mkShell {
      packages =
        [pkgs.gum]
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
