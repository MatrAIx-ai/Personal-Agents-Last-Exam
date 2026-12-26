#!/usr/bin/env bash
set -euo pipefail
pkg=$(cd "$(dirname "$0")/.." && pwd)
checkout="$pkg/.deps/pale-pr86"
field() {
  node -p "require(process.argv[1]).dependencies.find(d => d.id === 'brightwire-home')[process.argv[2]]" "$pkg/manifest.json" "$1"
}
revision=$(field revision)
source=$(field repository)
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
if [[ -e "$checkout" ]]; then
  [[ -f "$checkout/.git" && $(git -C "$checkout" rev-parse HEAD) == "$revision" ]] || {
    echo "Existing dependency checkout differs from the requested pin." >&2
    exit 1
  }
else
  if ! git -C "$pkg" cat-file -e "${revision}^{commit}" 2>/dev/null; then
    git -C "$pkg" fetch --quiet --no-tags "$source" "$revision"
  fi
  mkdir -p "$pkg/.deps"
  git -C "$pkg" worktree add --quiet --detach "$checkout" "$revision"
fi
if git -C "$checkout" symbolic-ref -q HEAD >/dev/null; then
  echo "Dependency checkout must have a detached HEAD." >&2
  exit 1
fi
echo "Detached dependency checkout at $revision"
