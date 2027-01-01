{
  lib,
  pkgs,
}: let
  config = lib.projectConfig.toolchain.supabase;
  inherit (pkgs) supabase-cli;
  package =
    if supabase-cli.version == config.version
    then supabase-cli
    else throw "Expected Supabase CLI ${config.version}, got ${supabase-cli.version}";
in {
  packages.supabase = package;
  env = config.environment or {};
}
