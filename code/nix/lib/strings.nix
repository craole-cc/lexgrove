{
  lib,
  pkgs,
  # filesystem,
}: let
  inherit (lib.lists) concatLists filter head isList;
  inherit (lib.meta) getExe;
  inherit (lib.strings) concatStringsSep escapeShellArg isString;

  toJSON = (pkgs.formats.json {}).generate;

  concat = delimiterOrInput: let
    _ctx = "strings.concat";
    isSingleArg = isList delimiterOrInput;
    delimiter =
      if isSingleArg
      then ""
      else delimiterOrInput;
    join = input: let
      input' =
        if isList input
        then filter (x: x != null) input
        else input;
    in
      if !(isString delimiter || delimiter == null)
      then throw "${_ctx}: delimiter must be a string or null"
      else if (input' == null) || (input' == [])
      then
        if delimiter == null
        then []
        else ""
      else if delimiter == null
      then
        if isList (head input')
        then concatLists (map (filter (x: x != null)) input')
        else concatStringsSep "" input'
      else if isList (head input')
      then map (group: concatStringsSep delimiter (filter (x: x != null) group)) input'
      else concatStringsSep delimiter input';
  in
    if isSingleArg
    then join delimiterOrInput
    else join;

  print = rec {
    gum = args: "CLICOLOR_FORCE=1 ${getExe pkgs.gum} ${args}";
    style = flags: text: ''"$(${gum "style ${flags} ${escapeShellArg text}"})"'';
    faint = flags: style "--foreground 244 ${flags}";
    bold = flags: style "--bold --foreground ${flags}";
    h1 = bold ''16 --background 212 --padding "0 1"'';
    h2 = bold "75 --underline";
    box = items: gum ''style --border rounded --border-foreground 212 --padding "0 2" ${concat " " items}'';
  };
in {
  inherit (lib.filesystem) asPath resolveVersion;
  inherit print toJSON;
}
