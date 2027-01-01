//! Git and child-process helpers shared by scripting commands.
//!
//! Commands are spawned as argv vectors (no shell), inheriting the
//! terminal so long-running subprocess output streams as it did under
//! the previous bash scripts.

use crate::utils::__internal::prelude::*;

/// Hint used when a network-facing git command fails.
pub const NETWORK_HINT: &str = "check your network and remote configuration";

fn command_failed(program: &str, args: &[&str], status: std::process::ExitStatus, hint: &'static str) -> Error {
  Error::CommandFailed {
    program: program.to_owned(),
    args: args.join(" "),
    status: status.to_string(),
    hint,
  }
}

fn spawn_failed(program: &str, source: IOError, hint: &'static str) -> Error {
  if source.kind() == IOErrorKind::NotFound {
    Error::CommandNotFound {
      program: program.to_owned(),
      hint,
    }
  } else {
    Error::Io { source }
  }
}

/// Resolve the repository root, or fail if not inside a git checkout.
pub(crate) fn repo_root() -> Result<PathBuf> {
  let output = Command::new("git").args(["rev-parse", "--show-toplevel"]).output()?;
  if !output.status.success() {
    return Err(Error::NotGitCheckout);
  }
  Ok(PathBuf::from(String::from_utf8_lossy(&output.stdout).trim()))
}

/// Fail if the tracked working tree has uncommitted or staged changes.
pub(crate) fn ensure_tracked_clean(context: &'static str) -> Result<()> {
  if !success("git", &["diff", "--quiet"])? || !success("git", &["diff", "--cached", "--quiet"])? {
    return Err(Error::DirtyTree { context });
  }
  Ok(())
}

/// Run a command with inherited stdio; fail (with hint) on nonzero exit.
pub(crate) fn run(program: &str, args: &[&str], hint: &'static str) -> Result<()> {
  tracing::debug!(program, ?args, "running command");
  let mut command = Command::new(program);
  command.args(args);
  match command.status() {
    Ok(status) if status.success() => Ok(()),
    Ok(status) => Err(command_failed(program, args, status, hint)),
    Err(source) => Err(spawn_failed(program, source, hint)),
  }
}

/// Run a command, capturing stdout (trimmed) on success.
pub(crate) fn output(program: &str, args: &[&str], hint: &'static str) -> Result<String> {
  tracing::debug!(program, ?args, "capturing command output");
  let mut command = Command::new(program);
  command.args(args);
  match command.output() {
    Ok(output) if output.status.success() => Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned()),
    Ok(output) => Err(command_failed(program, args, output.status, hint)),
    Err(source) => Err(spawn_failed(program, source, hint)),
  }
}

/// Probe whether a command exits successfully (output discarded).
pub(crate) fn success(program: &str, args: &[&str]) -> Result<bool> {
  Ok(
    Command::new(program)
      .args(args)
      .stdout(Stdio::null())
      .stderr(Stdio::null())
      .status()?
      .success(),
  )
}

/// Whether `refs/remotes/<remote_ref>` (or a fully-qualified ref) exists.
pub(crate) fn ref_exists(short: &str) -> Result<bool> {
  let reference = if short.starts_with("refs/") {
    short.to_owned()
  } else {
    format!("refs/remotes/{short}")
  };
  success("git", &["rev-parse", "--verify", "--quiet", &reference])
}

/// Whether a local branch exists.
pub(crate) fn local_branch_exists(branch: &str) -> Result<bool> {
  let reference = format!("refs/heads/{branch}");
  success("git", &["show-ref", "--verify", "--quiet", &reference])
}

/// Whether `ancestor` is an ancestor of `descendant`.
pub(crate) fn is_ancestor(ancestor: &str, descendant: &str) -> Result<bool> {
  success("git", &["merge-base", "--is-ancestor", ancestor, descendant])
}

/// Resolve a revision to its full hash.
pub(crate) fn rev_parse(rev: &str) -> Result<String> {
  output("git", &["rev-parse", rev], NETWORK_HINT)
}

/// Count commits in a rev range such as `origin/main..HEAD`.
pub(crate) fn rev_count(range: &str) -> Result<u64> {
  let count = output("git", &["rev-list", "--count", range], NETWORK_HINT)?;
  Ok(count.parse().unwrap_or(0))
}
