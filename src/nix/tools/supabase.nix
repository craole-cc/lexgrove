{
  __,
  config,
  pkgs,
}: let
  inherit (__.derivations) pkgsFrom;
  settings = config.toolchain.supabase;
  resolved = pkgsFrom {
    inherit pkgs;
    inputs = {};
    required = true;
    sources.supabase-cli = null;
  };
  supabase-cli = resolved.records.supabase-cli.package;
  package =
    if supabase-cli.version == settings.version
    then supabase-cli
    else throw "Expected Supabase CLI ${settings.version}, got ${supabase-cli.version}";
in {
  packages.supabase = package;
  env = settings.environment or {};
}
