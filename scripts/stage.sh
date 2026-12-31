#!/usr/bin/env bash
set -euo pipefail

usage() {
	cat <<'EOF'
.stage — sync staging, then serve the selected app

Usage: .stage [--serve|--no-serve] [--next|--rust|--app NAME] [--help] [-- SERVER_ARGS...]

Switches to `staging`, fast-forwards it to origin/staging, shows where
staging sits relative to origin/main, then (by default) starts the dev
server for the selected app target.

App target resolution, highest precedence first:
  1. --next / --rust / --app NAME
  2. $LEXGROVE_APP
  3. built-in default: next

`--serve` is the default; `--no-serve` only syncs (use this in scripts
and deploy gates). When both appear, the last one wins. Everything
after `--` is passed through to the app server command.

Known app targets: next (pnpm dev), rust (reserved; not configured yet).

Workflow:
  .stage                                      # sync staging + serve (you are here)
  git switch -c agent/<topic> staging         # branch from staging
  ... commit, verify with .lint/.test/.e2e, preview branches with .dev ...
  PR agent/<topic> -> staging                 # auto-merge when complete
  .stage --no-serve                           # back on staging, synced, no server
  .deploy                                     # fast-forward main to staging

`main` mirrors `staging`; pushes to main trigger CI deploy. Staging is
for review/build/preview only and is never deployed directly.
EOF
}

die() {
	printf 'error: %s\n' "$*" >&2
	exit 1
}

serve=1
app="${LEXGROVE_APP:-next}"
server_args=()

while [[ $# -gt 0 ]]; do
	case "${1}" in
	-h | --help)
		usage
		exit 0
		;;
	--serve)
		serve=1
		shift
		;;
	--no-serve)
		serve=0
		shift
		;;
	--next)
		app="next"
		shift
		;;
	--rust)
		app="rust"
		shift
		;;
	--app)
		if [[ $# -lt 2 ]]; then
			die "--app needs a value (next|rust)"
		fi
		app="${2}"
		shift 2
		;;
	--app=*)
		app="${1#--app=}"
		shift
		;;
	--)
		shift
		server_args=("$@")
		break
		;;
	*)
		die "unknown argument: ${1} (try .stage --help)"
		;;
	esac
done

case "${app}" in
next | rust) ;;
"") die "--app needs a value (next|rust)" ;;
*) die "unknown app target: ${app} (known: next, rust)" ;;
esac

serve_app() {
	case "${app}" in
	next)
		printf '\nServing app target "next" (pnpm dev)...\n'
		exec pnpm dev "${server_args[@]}"
		;;
	rust)
		die "app target \"rust\" is not configured yet (reserved for the Next-vs-Rust comparison); use --next"
		;;
	*)
		die "unknown app target: ${app} (known: next, rust)"
		;;
	esac
}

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
  .stage                                      # sync staging + serve (you are here)
  git switch -c agent/<topic> staging         # branch from staging
  ... commit, verify with .lint/.test/.e2e, preview branches with .dev ...
  PR agent/<topic> -> staging                 # auto-merge when complete
  .stage --no-serve                           # back on staging, synced, no server
  .deploy                                     # fast-forward main to staging

Local preview: .stage serves staging; .dev previews the current (feature) branch.
EOF

if [[ ${serve} -eq 1 ]]; then
	serve_app
fi
