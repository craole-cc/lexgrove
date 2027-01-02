//! `stage` command: sync the local `staging` branch, then (by default)
//! serve the selected app target.
//!
//! App target resolution, highest precedence first:
//!   1. `--typescript-next` / `--rust` / `--app NAME`
//!   2. `$<env_prefix>_APP` (`application.env_prefix` in the master config, read via the `configuration` crate)
//!   3. built-in default: `typescript.next`

use crate::commands::__internal::prelude::*;

/// App targets `rust.stage` knows how to serve.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AppTarget {
  /// The TypeScript/Next.js app (`pnpm dev`).
  TypescriptNext,
  /// The Rust app target (reserved for the Next-vs-Rust comparison).
  Rust,
}

impl FromStr for AppTarget {
  type Err = Error;

  fn from_str(value: &str) -> Result<Self> {
    match value.trim() {
      "typescript.next" | "next" => Ok(Self::TypescriptNext),
      "rust" => Ok(Self::Rust),
      other => Err(Error::UnknownApp(other.to_owned())),
    }
  }
}

/// Mutually exclusive app-selection flags.
#[derive(Debug, Args)]
#[group(id = "app_target", multiple = false)]
pub struct AppSelection {
  /// Serve the Next.js app target.
  #[arg(
    long = "typescript-next",
    visible_alias = "next",
    help = "Serve the TypeScript/Next.js app target"
  )]
  typescript_next: bool,

  /// Serve the Rust app target (reserved).
  #[arg(long, help = "Serve the Rust app target (reserved)")]
  rust: bool,

  /// App target by name: next|rust.
  #[arg(long, value_name = "NAME", help = "App target by name: next|rust")]
  app: Option<AppTarget>,
}

impl AppSelection {
  const fn explicit(&self) -> Option<AppTarget> {
    match self.app {
      Some(app) => Some(app),
      None => {
        if self.rust {
          Some(AppTarget::Rust)
        } else if self.typescript_next {
          Some(AppTarget::TypescriptNext)
        } else {
          None
        }
      }
    }
  }
}

impl clap::ValueEnum for AppTarget {
  fn value_variants<'a>() -> &'a [Self] {
    &[Self::TypescriptNext, Self::Rust]
  }

  fn to_possible_value(&self) -> Option<clap::builder::PossibleValue> {
    match self {
      Self::TypescriptNext => Some(clap::builder::PossibleValue::new("typescript.next")),
      Self::Rust => Some(clap::builder::PossibleValue::new("rust")),
    }
  }
}

/// Arguments for the `stage` command.
#[derive(Debug, Args)]
pub struct StageArgs {
  /// Serve the app after syncing (default).
  #[arg(
    long,
    action = clap::ArgAction::SetTrue,
    overrides_with = "no_serve",
    help = "Serve the app after syncing (default)"
  )]
  pub serve: bool,

  /// Only sync staging; do not start a server.
  #[arg(
    long,
    action = clap::ArgAction::SetTrue,
    overrides_with = "serve",
    help = "Only sync staging; do not start a server"
  )]
  pub no_serve: bool,

  /// App target selection (`--typescript-next` / `--rust` / `--app NAME`).
  #[command(flatten)]
  pub app_selection: AppSelection,

  /// Extra arguments passed to the app server command (after `--`).
  #[arg(last = true, value_name = "SERVER_ARGS")]
  pub server_args: Vec<String>,
}

/// Resolve the app target: explicit flag, else env value, else `typescript.next`.
fn resolve_app(explicit: Option<AppTarget>, env_value: Option<String>) -> Result<AppTarget> {
  if let Some(app) = explicit {
    return Ok(app);
  }
  match env_value {
    Some(value) if !value.trim().is_empty() => value.parse(),
    _ => Ok(AppTarget::TypescriptNext),
  }
}

const WORKFLOW: &str = r"
Workflow:
  rust.stage                                  # sync staging + serve (you are here)
  git switch -c agent/<topic> staging         # branch from staging
  ... commit, verify with typescript.next.lint/typescript.next.test/typescript.next.test.e2e, preview branches with typescript.next.dev ...
  PR agent/<topic> -> staging                 # auto-merge when complete
  rust.stage --no-serve                       # back on staging, synced, no server
  rust.deploy                                 # fast-forward main to staging

Local preview: rust.stage serves staging; typescript.next.dev previews the current (feature) branch.
";

fn serve_app(app: AppTarget, server_args: &[String]) -> Result<()> {
  match app {
    AppTarget::TypescriptNext => {
      println!("\nServing app target \"typescript.next\" (pnpm dev)...");
      let mut command = Command::new("pnpm");
      command.args(["--dir", "code/typescript/next", "dev"]).args(server_args);
      match command.status() {
        Ok(status) => match status.code() {
          Some(0) | None => Ok(()),
          Some(code) => Err(Error::ServeFailed {
            app: "typescript.next",
            code,
          }),
        },
        Err(source) if source.kind() == IOErrorKind::NotFound => Err(Error::CommandNotFound {
          program: "pnpm".to_owned(),
          hint: "run inside the dev shell or install pnpm",
        }),
        Err(source) => Err(Error::from(source)),
      }
    }
    AppTarget::Rust => Err(Error::RustNotConfigured),
  }
}

/// Run the `stage` command.
pub(crate) fn run(args: &StageArgs) -> Result<()> {
  let app = resolve_app(args.app_selection.explicit(), configuration::env("APP").ok())?;
  let serve = !args.no_serve;

  let root = git::repo_root()?;
  env::set_current_dir(&root)?;
  git::ensure_tracked_clean("before switching branches")?;
  git::run("git", &["fetch", "--prune", "origin"], git::NETWORK_HINT)?;

  if !git::ref_exists("refs/remotes/origin/staging")? {
    if !git::ref_exists("refs/remotes/origin/main")? {
      return Err(Error::OriginMainMissing);
    }
    println!("Bootstrapping remote staging from origin/main...");
    git::run(
      "git",
      &["push", "origin", "refs/remotes/origin/main:refs/heads/staging"],
      git::NETWORK_HINT,
    )?;
    git::run("git", &["fetch", "origin"], git::NETWORK_HINT)?;
  }

  if git::local_branch_exists("staging")? {
    git::run("git", &["switch", "staging"], "commit or stash tracked changes first")?;
  } else {
    git::run("git", &["switch", "-c", "staging", "origin/staging"], git::NETWORK_HINT)?;
  }
  // Best-effort: align tracking with origin/staging when possible.
  let _ = Command::new("git")
    .args(["branch", "--set-upstream-to=origin/staging", "staging"])
    .stdout(std::process::Stdio::null())
    .stderr(std::process::Stdio::null())
    .status();

  if !git::success("git", &["merge", "--ff-only", "origin/staging"])? {
    return Err(Error::DivergedStaging);
  }

  let ahead_of_main = git::rev_count("origin/main..HEAD")?;
  let behind_main = git::rev_count("HEAD..origin/main")?;
  let branch_name = git::output("git", &["branch", "--show-current"], git::NETWORK_HINT)?;
  let head_short = git::output("git", &["rev-parse", "--short", "HEAD"], git::NETWORK_HINT)?;
  let head_subject = git::output("git", &["log", "-1", "--format=%s"], git::NETWORK_HINT)?;

  println!("\nStaging synced: {branch_name} @ {head_short} — {head_subject}");
  println!("Relative to origin/main: {ahead_of_main} ahead, {behind_main} behind");
  if behind_main > 0 {
    eprintln!("warning: origin/main has commits not in staging; reconcile before rust.deploy");
  }
  println!("\nRecent staging commits:");
  git::run("git", &["log", "--oneline", "--decorate", "-5"], git::NETWORK_HINT)?;
  println!("{WORKFLOW}");

  if serve {
    serve_app(app, &args.server_args)?;
  }
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::{
    AppTarget,
    resolve_app,
  };

  #[test]
  fn explicit_flag_wins_over_env() {
    let resolved =
      resolve_app(Some(AppTarget::Rust), Some("typescript.next".to_owned())).expect("explicit app resolves");
    assert_eq!(resolved, AppTarget::Rust);
  }

  #[test]
  fn env_is_used_without_flag() {
    let resolved = resolve_app(None, Some("rust".to_owned())).expect("env app resolves");
    assert_eq!(resolved, AppTarget::Rust);
  }

  #[test]
  fn default_is_next() {
    assert_eq!(
      resolve_app(None, None).expect("default resolves"),
      AppTarget::TypescriptNext
    );
    assert_eq!(
      resolve_app(None, Some(String::new())).expect("empty env resolves"),
      AppTarget::TypescriptNext
    );
    assert_eq!(
      resolve_app(None, Some("  ".to_owned())).expect("blank env resolves"),
      AppTarget::TypescriptNext
    );
  }

  #[test]
  fn unknown_env_target_errors() {
    assert!(resolve_app(None, Some("deno".to_owned())).is_err());
  }
}
