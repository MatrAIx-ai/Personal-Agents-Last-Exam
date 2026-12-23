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
node "$pkg/authoring/build.cjs" "$out/line-k" --benchline "$bench" --history line-k
node "$pkg/authoring/run-control.cjs" "$out/line-k" reference > "$out/controls/line-k.json"
node "$pkg/authoring/run-control.cjs" "$out/line-k" alternate > "$out/controls/line-k-alternate.json"
node "$pkg/authoring/build.cjs" "$out/hinted" --benchline "$bench" --hinted
for mode in reference alternate nop missing late duplicate raw loan equal noqa repeat tiebreak cards badclaim noproof caps backfill path checks identity queue protected early; do
  node "$pkg/authoring/run-control.cjs" "$out/primary" "$mode" > "$out/controls/$mode.json"
done
node "$pkg/authoring/run-control.cjs" "$out/hinted" reference > "$out/controls/hint.json"
for agent in oracle nop; do
  harbor run --yes -p "$out/primary" -a "$agent" --jobs-dir "$out/jobs" --job-name "$agent"
  node "$pkg/authoring/check-harbor.cjs" "$out/jobs/$agent" "$agent"
done
