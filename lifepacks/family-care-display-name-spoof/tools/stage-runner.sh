#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .artifacts
dest=.artifacts/runner
if [[ -f "$dest/scripts/lifepack/to-harbor.cjs" ]]; then exit 0; fi
tmp=$(mktemp -d .artifacts/runner.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
git -C ../.. archive 40393ae0b3678ed39435542f184b6b4c48c08ea4 runtime package.json LICENSE apps examples/apps apps.registry.json examples/registry.json | tar -x -C "$tmp"
git -C "${HARBOR_STEPS:-/workspace/harbor-steps-75/repo}" archive 11cd08a2f0a94794b6c06083a83309004715f350 scripts/lifepack | tar -x -C "$tmp"
if ! mv -T "$tmp" "$dest"; then test -f "$dest/scripts/lifepack/to-harbor.cjs"; fi
