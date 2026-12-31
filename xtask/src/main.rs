//! Lexgrove workspace automation.
//!
//! Run via the cargo alias (`cargo xtask <command>`) from anywhere in
//! the checkout, or through the flake dev-shell aliases `.stage` and
//! `.deploy`. Commands another shell would run are spawned directly
//! as argv vectors — no shell is involved at any layer.

mod deploy;
mod error;
mod git;
mod stage;

use clap::{
  Parser,
  Subcommand,
};

/// Lexgrove workspace automation.
#[derive(Debug, Parser)]
#[command(name = "xtask", version, about = "Lexgrove workspace automation")]
struct Cli {
  /// Command to run.
  #[command(subcommand)]
  command: Commands,
}

/// Available xtask commands.
#[derive(Debug, Subcommand)]
enum Commands {
  /// Sync staging, then serve the selected app (default).
  Stage(stage::StageArgs),

  /// Gate staging, then fast-forward main to it.
  Deploy(deploy::DeployArgs),
}

fn main() -> miette::Result<()> {
  let Cli { command } = Cli::parse();
  match command {
    Commands::Stage(args) => stage::run(&args),
    Commands::Deploy(args) => deploy::run(&args),
  }?;
  Ok(())
}
