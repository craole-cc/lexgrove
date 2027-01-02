//! Workspace automation.
//!
//! Run via `cargo run --manifest-path code/rust/Cargo.toml -p scripts -- <command>` from the checkout, or
//! through the flake dev-shell aliases `rust.stage` and `rust.deploy`.
//! Commands another shell would run are spawned directly
//! as argv vectors — no shell is involved at any layer.

mod commands;
mod error;
#[cfg(test)]
mod tests;
mod utils;

include!("prelude.rs");

use crate::__internal::prelude::*;

fn main() -> Report {
  let Cli { command, verbose } = Cli::parse();
  tracing_subscriber::fmt()
    .with_max_level(if verbose {
      tracing::Level::DEBUG
    } else {
      tracing::Level::WARN
    })
    .with_writer(stderr)
    .init();
  match command {
    Commands::Stage(args) => stage::run(&args),
    Commands::Deploy(args) => deploy::run(&args),
  }?;
  Ok(())
}
