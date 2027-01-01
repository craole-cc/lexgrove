{
  __,
  config,
  pkgs,
}: let
  inherit (__.derivations) pkgsFrom;
  supabase = {
    config = config.toolchain.supabase;
    resolved = pkgsFrom {
      inherit pkgs;
      inputs = {};
      required = true;
      sources.supabase-cli = null;
    };
    package = let
      inherit (supabase.resolved.records.supabase-cli) package;
    in
      if package.version == supabase.config.version
      then package
      else throw "Expected Supabase CLI ${supabase.config.version}, got ${package.version}";
    env = supabase.config.environment or {};
  };
in {
  packages.supabase = supabase.package;
  inherit (supabase) env;
}
