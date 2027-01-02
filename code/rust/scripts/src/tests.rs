use {
  super::{
    Cli,
    Commands,
  },
  clap::{
    CommandFactory,
    Parser,
    error::ErrorKind,
  },
};

#[test]
fn command_definition_is_valid() {
  Cli::command().debug_assert();
}

#[test]
fn deploy_accepts_dry_run_and_global_verbose() {
  let cli = Cli::try_parse_from(["scripts", "deploy", "--dry-run", "--verbose"]).unwrap();
  assert!(cli.verbose);
  assert!(matches!(cli.command, Commands::Deploy(args) if args.dry_run));
}

#[test]
fn stage_rejects_conflicting_targets() {
  let error = Cli::try_parse_from(["scripts", "stage", "--next", "--rust"]).unwrap_err();
  assert_eq!(error.kind(), ErrorKind::ArgumentConflict);
}

#[test]
fn stage_rejects_unknown_target() {
  assert!(Cli::try_parse_from(["scripts", "stage", "--app", "unknown"]).is_err());
}
