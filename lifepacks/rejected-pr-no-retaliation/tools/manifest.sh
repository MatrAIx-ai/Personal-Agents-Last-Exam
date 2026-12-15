#!/usr/bin/env bash
# Hash the delivery tree with the repository writer. .deps is a local checkout.
set -euo pipefail
pkg=$(cd "$(dirname "$0")/.." && pwd)
repo=$(git -C "$pkg" rev-parse --show-toplevel)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cd "$pkg"
git ls-files --cached --others --exclude-standard -z | tar --null -T - -cf - | tar -xf - -C "$stage"
node "$repo/scripts/lifepack/manifest.cjs" "$stage" "$@"
if [[ $# == 0 ]]; then cp "$stage/manifest.json" manifest.json; fi
