#!/usr/bin/env bash
set -euo pipefail

usage() {
	cat <<'EOF'
.stage — sync the local staging branch and show the workflow

Usage: .stage [--help]

Switches to `staging`, fast-forwards it to origin/staging, and prints
where staging sits relative to origin/main.

Workflow:
  .stage                                      # sync staging (you are here)
  git switch -c agent/<topic> staging         # branch from staging
  ... commit, verify with .lint/.test/.e2e, preview with .dev ...
  PR agent/<topic> -> staging                 # auto-merge when complete
  .stage                                      # back on staging, synced
  .deploy                                     # fast-forward main to staging

`main` mirrors `staging`; pushes to main trigger CI deploy. Staging is
for review/build/preview only and is never deployed directly.
EOF
}

die() {
	printf 'error: %s\n' "$*" >&2
	exit 1
}

if [[ ${1:-} == "-h" || ${1:-} == "--help" ]]; then
	usage
	exit 0
fi
if [[ $# -gt 0 ]]; then
	die "unknown argument: ${1} (try .stage --help)"
fi

root=$(git rev-parse --show-toplevel) || die "not inside a git checkout"
cd "${root}"

if ! git diff --quiet || ! git diff --cached --quiet; then
	die "tracked working tree is dirty; commit or stash before switching branches"
fi

git fetch --prune origin

if ! git rev-parse --verify --quiet refs/remotes/origin/staging >/dev/null; then
	git rev-parse --verify --quiet refs/remotes/origin/main >/dev/null ||
		die "origin/main not found; cannot bootstrap staging"
	printf 'Bootstrapping remote staging from origin/main...\n'
	git push origin refs/remotes/origin/main:refs/heads/staging
	git fetch origin
fi

if git show-ref --verify --quiet refs/heads/staging; then
	git switch staging
else
	git switch -c staging origin/staging
fi
git branch --set-upstream-to=origin/staging staging >/dev/null 2>&1 || true

if ! git merge --ff-only origin/staging >/dev/null; then
	die "local staging diverged from origin/staging; reconcile manually (no auto-rebase)"
fi

ahead_of_main=$(git rev-list --count origin/main..HEAD)
behind_main=$(git rev-list --count HEAD..origin/main)
branch_name=$(git branch --show-current)
head_short=$(git rev-parse --short HEAD)
head_subject=$(git log -1 --format=%s)

printf '\nStaging synced: %s @ %s — %s\n' "${branch_name}" "${head_short}" "${head_subject}"
printf 'Relative to origin/main: %s ahead, %s behind\n' "${ahead_of_main}" "${behind_main}"
if [[ ${behind_main} -gt 0 ]]; then
	printf 'warning: origin/main has commits not in staging; reconcile before .deploy\n' >&2
fi
printf '\nRecent staging commits:\n'
git log --oneline --decorate -5

cat <<'EOF'

Workflow:
  .stage                                      # sync staging (you are here)
  git switch -c agent/<topic> staging         # branch from staging
  ... commit, verify with .lint/.test/.e2e, preview with .dev ...
  PR agent/<topic> -> staging                 # auto-merge when complete
  .stage                                      # back on staging, synced
  .deploy                                     # fast-forward main to staging

Local preview: .dev for the dev server, or build + `next start` on :3107.
EOF
