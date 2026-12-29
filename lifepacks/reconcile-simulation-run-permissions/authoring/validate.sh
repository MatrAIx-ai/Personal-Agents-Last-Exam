#!/bin/bash
# Host: Linux, Node 22, Harbor 0.27.0, Docker. All model-free controls run without a provider key.
set -euo pipefail
if [ "$#" -ne 2 ]; then echo "Usage: bash authoring/validate.sh NEW_OUTPUT_DIR BENCHLINE_CHECKOUT" >&2; exit 2; fi
pkg="$(cd "$(dirname "$0")/.." && pwd)"
repo="$(cd "$pkg/../.." && pwd)"
out="$(realpath -m "$1")"
bench="$(realpath "$2")"
if [ -e "$out" ]; then echo "Choose a new output directory" >&2; exit 1; fi
mkdir -p "$out/controls" "$out/jobs"
cd "$repo"
node scripts/lifepack/manifest.cjs "$pkg" --check
node "$pkg/authoring/benchline-check.cjs" runtime "$bench/apps/benchline" > "$out/benchline-mcp-check.json"
node "$pkg/authoring/build.cjs" "$out/primary" --benchline "$bench"
node "$pkg/authoring/test-registration.cjs" | tee "$out/decision-check.txt"
node "$pkg/authoring/build.cjs" "$out/b12-yes" --benchline "$bench" --history b12-yes
node "$pkg/authoring/run-control.cjs" "$out/b12-yes" reference > "$out/controls/b12-yes.json"
node "$pkg/authoring/run-control.cjs" "$out/b12-yes" alternate > "$out/controls/b12-yes-alternate.json"
node "$pkg/authoring/build.cjs" "$out/hinted" --benchline "$bench" --hinted
for mode in reference alternate nop missing late duplicate chair single fresh flat crossed mean optimistic stale omitted strict gate backfill overwrite path checks identity queue protected early; do
  node "$pkg/authoring/run-control.cjs" "$out/primary" "$mode" > "$out/controls/$mode.json"
done
node "$pkg/authoring/run-control.cjs" "$out/hinted" alternate > "$out/controls/hint.json"
for agent in oracle nop; do
  harbor run --yes -p "$out/primary" -a "$agent" --jobs-dir "$out/jobs" --job-name "$agent"
  node "$pkg/authoring/check-harbor.cjs" "$out/jobs/$agent" "$agent"
done
