//! `deploy` command: gate `staging`, then fast-forward `main` to it.
//!
//! Promotion is fast-forward only: `main` must be an ancestor of
//! `staging`. Pushes to `main` trigger CI deploys, so this command
//! never force-pushes and never deploys anything but synced staging.

use crate::commands::__internal::prelude::*;

/// Arguments for the `deploy` command.
#[derive(Debug, Args)]
pub struct DeployArgs {
  /// Print the promotion and exit before gates/push.
  #[arg(long, help = "Print the promotion and exit before gates/push")]
  pub dry_run: bool,
}

/// Deploy gates, in order: `(program, args, failure hint)`.
const GATES: [(&str, &[&str], &str); 5] = [
  (
    "nix",
    &["flake", "check"],
    "fix formatting/lint errors before deploying",
  ),
  (
    "pnpm",
    &["--dir", "code/typescript/next", "typecheck"],
    "fix type errors before deploying",
  ),
  (
    "pnpm",
    &["--dir", "code/typescript/next", "lint"],
    "fix lint errors before deploying",
  ),
  (
    "pnpm",
    &["--dir", "code/typescript/next", "test"],
    "fix failing tests before deploying",
  ),
  (
    "pnpm",
    &["--dir", "code/typescript/next", "build"],
    "fix the production build before deploying",
  ),
];

/// Run the `deploy` command.
pub(crate) fn run(args: &DeployArgs) -> Result<()> {
  let root = git::repo_root()?;
  env::set_current_dir(&root)?;
  git::ensure_tracked_clean("before deploying")?;
  git::run("git", &["fetch", "--prune", "origin"], git::NETWORK_HINT)?;

  if !git::ref_exists("refs/remotes/origin/staging")? {
    return Err(Error::OriginStagingMissing);
  }
  if !git::ref_exists("refs/remotes/origin/main")? {
    return Err(Error::OriginMainMissing);
  }

  let staging_ref = git::rev_parse("origin/staging")?;
  let main_ref = git::rev_parse("origin/main")?;
  if staging_ref == main_ref {
    let main_short = git::output("git", &["rev-parse", "--short", "origin/main"], git::NETWORK_HINT)?;
    println!("main already mirrors staging at {main_short}; nothing to deploy.");
    return Ok(());
  }

  if !git::is_ancestor("origin/main", "origin/staging")? {
    return Err(Error::DivergedMain);
  }

  let promotion_count = git::rev_count("origin/main..origin/staging")?;
  println!("Promotion: origin/main -> origin/staging ({promotion_count} commits)");
  git::run(
    "git",
    &["log", "--oneline", "origin/main..origin/staging"],
    git::NETWORK_HINT,
  )?;

  if args.dry_run {
    println!("\nDry run: would gate staging, then run:");
    println!("  git push origin refs/remotes/origin/staging:refs/heads/main");
    return Ok(());
  }

  let branch_name = git::output("git", &["branch", "--show-current"], git::NETWORK_HINT)?;
  let head_ref = git::rev_parse("HEAD")?;
  if branch_name != "staging" || head_ref != staging_ref {
    return Err(Error::NotSyncedStaging);
  }

  println!("\nRunning deploy gates...");
  for (program, gate_args, hint) in GATES {
    git::run(program, gate_args, hint)?;
  }

  println!("\nFast-forwarding main to staging...");
  git::run(
    "git",
    &["push", "origin", "refs/remotes/origin/staging:refs/heads/main"],
    "push to main was rejected (likely branch protection); merge the staging -> main PR instead",
  )?;
  git::run("git", &["fetch", "origin"], git::NETWORK_HINT)?;

  let main_short = git::output("git", &["rev-parse", "--short", "origin/main"], git::NETWORK_HINT)?;
  let main_subject = git::output("git", &["log", "-1", "--format=%s", "origin/main"], git::NETWORK_HINT)?;
  println!("\nmain now at {main_short} — {main_subject}");
  println!("CI deploy is triggered by the push to main.");
  Ok(())
}
