//! Typed failures for scripting commands.
//!
//! Errors derive `miette::Diagnostic` so the process boundary can render
//! codes and hints, mirroring the boundary style used by the source-of-truth
//! project's script checkers.

use crate::__internal::prelude::*;

/// Convenience alias for fallible scripting operations.
pub type Result<T> = StdResult<T, Error>;

/// Result carrying a diagnostic report at the process boundary.
pub type Report<T = ()> = StdResult<T, miette::Report>;

/// Failures returned by scripting commands.
#[derive(Debug, ThisError, Diagnostic)]
pub enum Error {
  /// Not inside a git checkout.
  #[error("not inside a git checkout")]
  #[diagnostic(code(scripts::not_a_git_checkout), help("run from inside the repository"))]
  NotGitCheckout,

  /// Tracked working tree has uncommitted changes.
  #[error("tracked working tree is dirty ({context})")]
  #[diagnostic(code(scripts::dirty_tree), help("commit or stash the tracked changes first"))]
  DirtyTree {
    /// What the caller was about to do (e.g. "before switching branches").
    context: &'static str,
  },

  /// `origin/main` could not be found.
  #[error("origin/main not found")]
  #[diagnostic(
    code(scripts::origin_main_missing),
    help("fetch from origin and check the remote configuration")
  )]
  OriginMainMissing,

  /// `origin/staging` could not be found.
  #[error("origin/staging not found")]
  #[diagnostic(
    code(scripts::origin_staging_missing),
    help("run `cargo run --manifest-path code/rust/Cargo.toml -p scripts -- stage` to bootstrap/sync staging")
  )]
  OriginStagingMissing,

  /// Local staging diverged from its remote.
  #[error("local staging diverged from origin/staging")]
  #[diagnostic(
    code(scripts::staging_diverged),
    help("reconcile manually; scripts never auto-rebases")
  )]
  DivergedStaging,

  /// `main` is not an ancestor of `staging`, so promotion cannot fast-forward.
  #[error("origin/main is not an ancestor of origin/staging")]
  #[diagnostic(
    code(scripts::main_diverged),
    help("reconcile with a staging -> main PR; scripts never force-pushes")
  )]
  DivergedMain,

  /// Local staging is not synced at `origin/staging`.
  #[error("local staging is not synced at origin/staging")]
  #[diagnostic(
    code(scripts::staging_not_synced),
    help("run `cargo run --manifest-path code/rust/Cargo.toml -p scripts -- stage --no-serve` first")
  )]
  NotSyncedStaging,

  /// Unknown app target name.
  #[error("unknown app target: {0} (known: next, rust)")]
  #[diagnostic(
    code(scripts::unknown_app),
    help("pass a known target: --next, --rust, or --app <NAME>")
  )]
  UnknownApp(String),

  /// The Rust app target is reserved but not configured yet.
  #[error("app target \"rust\" is not configured yet")]
  #[diagnostic(
    code(scripts::rust_not_configured),
    help("reserved for the Next-vs-Rust comparison; use --next until the Rust app target lands")
  )]
  RustNotConfigured,

  /// A child command exited unsuccessfully.
  #[error("command `{program} {args}` failed with {status}; {hint}")]
  #[diagnostic(code(scripts::command_failed))]
  CommandFailed {
    /// Program that was run.
    program: String,
    /// Arguments it was run with, space-joined for display.
    args: String,
    /// How the command terminated (exit status or signal), for display.
    status: String,
    /// Human hint for fixing the failure.
    hint: &'static str,
  },

  /// A child command could not be found on `PATH`.
  #[error("command not found: {program}; {hint}")]
  #[diagnostic(code(scripts::command_not_found))]
  CommandNotFound {
    /// Program that could not be spawned.
    program: String,
    /// Human hint for fixing the failure.
    hint: &'static str,
  },

  /// The app server exited with a nonzero code.
  #[error("app server ({app}) exited with code {code}")]
  #[diagnostic(code(scripts::serve_failed), help("see the server output above"))]
  ServeFailed {
    /// App target that was served.
    app: &'static str,
    /// Exit code reported by the server.
    code: i32,
  },

  /// Underlying I/O failure.
  #[error("io error: {source}")]
  #[diagnostic(code(scripts::io))]
  Io {
    /// The original I/O error.
    #[source]
    source: IOError,
  },
}

impl From<IOError> for Error {
  fn from(source: IOError) -> Self {
    Self::Io { source }
  }
}
