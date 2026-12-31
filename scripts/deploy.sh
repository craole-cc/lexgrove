#!/usr/bin/env bash
set -euo pipefail

usage() {
	cat <<'EOF'
.deploy — promote staging to main (fast-forward only)

Usage: .deploy [--dry-run|--help]

Run .stage --no-serve first. This script:
  1. fetches and verifies origin/main is an ancestor of origin/staging
  2. requires a clean tracked tree on local staging at origin/staging
  3. runs the gates: nix flake check, pnpm typecheck, pnpm lint, pnpm test, pnpm build
  4. fast-forwards main to staging: git push origin staging:main

Pushes to main trigger CI deploy. --dry-run prints the promotion and
exits before gates/push. There is no force-push path; if main diverged
from staging, reconcile with a staging -> main PR first.
EOF
}

die() {
	printf 'error: %s\n' "$*" >&2
	exit 1
}

dry_run=0
for arg in "$@"; do
	case "${arg}" in
	--dry-run)
		dry_run=1
		;;
	-h | --help)
		usage
		exit 0
		;;
	*)
		die "unknown argument: ${arg} (try .deploy --help)"
		;;
	esac
done

root=$(git rev-parse --show-toplevel) || die "not inside a git checkout"
cd "${root}"

if ! git diff --quiet || ! git diff --cached --quiet; then
	die "tracked working tree is dirty; commit or stash before deploying"
fi

git fetch --prune origin

git rev-parse --verify --quiet refs/remotes/origin/staging >/dev/null ||
	die "origin/staging not found; run .stage to bootstrap/sync staging"
git rev-parse --verify --quiet refs/remotes/origin/main >/dev/null ||
	die "origin/main not found"

staging_ref=$(git rev-parse origin/staging)
main_ref=$(git rev-parse origin/main)

if [[ ${staging_ref} == "${main_ref}" ]]; then
	main_short=$(git rev-parse --short origin/main)
	printf 'main already mirrors staging at %s; nothing to deploy.\n' "${main_short}"
	exit 0
fi

if ! git merge-base --is-ancestor origin/main origin/staging; then
	die "origin/main is not an ancestor of origin/staging; reconcile with a staging -> main PR (no force-push)"
fi

promotion_count=$(git rev-list --count origin/main..origin/staging)
printf 'Promotion: origin/main -> origin/staging (%s commits)\n' "${promotion_count}"
git log --oneline origin/main..origin/staging

if [[ ${dry_run} -eq 1 ]]; then
	printf '\nDry run: would gate staging, then run:\n  git push origin refs/remotes/origin/staging:refs/heads/main\n'
	exit 0
fi

branch_name=$(git branch --show-current)
head_ref=$(git rev-parse HEAD)
if [[ ${branch_name} != "staging" || ${head_ref} != "${staging_ref}" ]]; then
	die "local staging is not synced at origin/staging; run .stage first"
fi

printf '\nRunning deploy gates...\n'
nix flake check
pnpm typecheck
pnpm lint
pnpm test
pnpm build

printf '\nFast-forwarding main to staging...\n'
if ! git push origin refs/remotes/origin/staging:refs/heads/main; then
	die "push to main was rejected (likely branch protection); merge the staging -> main PR instead"
fi
git fetch origin
main_short=$(git rev-parse --short origin/main)
main_subject=$(git log -1 --format=%s origin/main)
printf '\nmain now at %s — %s\n' "${main_short}" "${main_subject}"
printf 'CI deploy is triggered by the push to main.\n'
