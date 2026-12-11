#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
pin=9fb36020126f7e40a98ae06a2f9cdc19c7f2a66a
cache=.deps/.artifacts
mkdir -p "$cache"
if [[ ! -d "$cache/kinthread" ]]; then
  tmp=$(mktemp -d "$cache/fetch.XXXXXXXX")
  trap 'rm -rf "$tmp"' EXIT
  git init -q --bare "$tmp/git"
  checkout=${KINTHREAD_CHECKOUT:-/workspace/pale-kinthread-r4}
  depth=(--depth=1)
  if git -C "$checkout" cat-file -e "$pin^{commit}" 2>/dev/null; then
    depth=()
    git -C "$checkout" rev-parse --path-format=absolute --git-path objects > "$tmp/git/objects/info/alternates"
    git -C "$tmp/git" update-ref refs/heads/local-cache "$pin"
  fi
  if ! git -C "$tmp/git" -c http.lowSpeedTime=90 -c http.lowSpeedLimit=512 fetch -q --no-tags "${depth[@]}" https://github.com/suraj-ranganath/Personal-Agents-Last-Exam "$pin"; then
    git -C "$checkout" cat-file -e "$pin^{commit}"
    source_repo=$checkout
  else
    source_repo="$tmp/git"
  fi
  git -C "$source_repo" archive "$pin:apps/kinthread" --prefix=kinthread/ | tar -x -C "$tmp"
  node tools/verify-deps.cjs "$tmp/kinthread"
  if ! mv -T "$tmp/kinthread" "$cache/kinthread"; then test -d "$cache/kinthread"; fi
fi
node tools/verify-deps.cjs
