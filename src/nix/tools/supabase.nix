{
  config,
  pkgs,
}: let
  settings = config.toolchain.supabase;
  inherit (pkgs) supabase-cli;
  package =
    if supabase-cli.version == settings.version
    then supabase-cli
    else throw "Expected Supabase CLI ${settings.version}, got ${supabase-cli.version}";
in {
  packages.supabase = package;
  env = settings.environment or {};
}
