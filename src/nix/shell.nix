{
  lix,
  pkgs ? lix.pkgs,
}: let
  inherit (lix.attrsets) attrNames attrValues collectAttrs genAttrs hasAttr filterAttrs isEnabledToolkit mapAttrsToList optionalAttrs;
  inherit (lix.lists) any filter foldl' concatMap genList groupBy optionals sort;
  inherit (lix.strings) asPath concatStringsSep optionalString print stringLength substring toUpper;
  inherit (lix.trivial) max;
  inherit (lix.meta) getExe;
  inherit (pkgs.stdenv.hostPlatform) isLinux;
  inherit (lix.trivial) writeTextFile;
  inherit (lix.config) application toolchain;

  enabled = filterAttrs (name: _: isEnabledToolkit name) toolchain;

  collectTool = name:
    optionalAttrs (hasAttr name toolchain) (collectAttrs name toolchain);

  toolingFor = names: let
    commands =
      concatMap (tool:
        concatMap (category:
          mapAttrsToList (alias: command:
            command
            // {
              inherit category;
              alias = "${toolchain}.${alias}";
            })
          toolchain.${tool}.commands.${category})
        (attrNames (toolchain.${tool}.commands or {})))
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
            ${optionalString root ''cd "$(${getExe pkgs.git} rev-parse --show-toplevel)" || exit 1''}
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

  shellHookFor = tooling: let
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
      ++ ["\"\"" (print.faint "" "Refer to .app.toml for details.")]
    );

  shellEnv =
    optionalAttrs (toolchain ? next) {NEXT_TELEMETRY_DISABLED = "1";}
    // (toolchain.supabase.env or {})
    // optionalAttrs (isLinux && toolchain ? next) {
      PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = getExe pkgs.chromium;
    };

  mkDevShell = includeRust: let
    names = filter (name: includeRust || name != "rust") (attrNames enabled);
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
        ++ optionals (toolchain ? next && toolchain.next ? nodejs) [toolchain.next.nodejs]
        ++ optionals (toolchain ? next && toolchain.next ? pnpm) [toolchain.next.pnpm]
        ++ attrValues (toolchain.treefmt.packages or {})
        ++ attrValues (toolchain.python.packages or {})
        ++ attrValues (toolchain.supabase.packages or {})
        ++ aliasesFor tooling
        ++ optionals (isLinux && toolchain ? next) [pkgs.chromium];

      inputsFrom = optionals (includeRust && toolchain ? rust) [toolchain.rust.shell];
      env = shellEnv // optionalAttrs (includeRust && toolchain ? rust) toolchain.rust.env;
      shellHook = shellHookFor tooling;
    };
  core = mkDevShell false;
  rust = mkDevShell true;
in
  {
    checks = collectTool "checks";
    devShells =
      {
        inherit core;
        default =
          if toolchain ? rust
          then rust
          else core;
      }
      // optionalAttrs (toolchain ? rust) {inherit rust;};
    formatter = toolchain.treefmt.formatter or pkgs.alejandra;
  }
  // genAttrs ["apps" "packages"] collectTool
