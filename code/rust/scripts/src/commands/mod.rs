pub mod deploy;
pub mod stage;

use crate::__internal::prelude::{
  Parser,
  Subcommand,
};

/// Workspace automation.
#[derive(Debug, Parser)]
#[command(version, about)]
pub struct Cli {
  /// Show diagnostic information about child processes.
  #[arg(long, global = true)]
  pub verbose: bool,

  /// Command to run.
  #[command(subcommand)]
  pub command: Commands,
}

/// Available scripting commands.
#[derive(Debug, Subcommand)]
pub enum Commands {
  /// Sync staging, then serve the selected app (default).
  Stage(stage::StageArgs),

  /// Gate staging, then fast-forward main to it.
  Deploy(deploy::DeployArgs),
}

pub mod __internal {
  pub mod prelude {
    pub use crate::__internal::prelude::*;
  }
}

pub mod prelude {
  pub use super::{
    Cli,
    Commands,
    deploy,
    stage,
  };
}
