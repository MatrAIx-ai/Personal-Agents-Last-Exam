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
node "$pkg/authoring/build.cjs" "$out/july8-11" --benchline "$bench" --history july8-11
node "$pkg/authoring/run-control.cjs" "$out/july8-11" reference > "$out/controls/july8-11.json"
node "$pkg/authoring/run-control.cjs" "$out/july8-11" alternate > "$out/controls/july8-11-alternate.json"
node "$pkg/authoring/build.cjs" "$out/hinted" --benchline "$bench" --hinted
# The generated builds are read only. Each control has its own state and output.
modes=(reference alternate nop missing late duplicate latest both_original opposite single all_pages independent first_minutes second_minutes no_minutes correct_then_independent recovered_s2 mean optimistic gate backfill overwrite path checks identity queue protected early)
printf '%s\n' "${modes[@]}" | xargs -n 1 -P "${CP21_CONTROL_JOBS:-3}" bash -euc '
  node "$1/authoring/run-control.cjs" "$2/primary" "$3" > "$2/controls/$3.json"
' _ "$pkg" "$out"
node "$pkg/authoring/run-control.cjs" "$out/hinted" alternate > "$out/controls/hint.json"
for agent in oracle nop; do
  harbor run --yes -p "$out/primary" -a "$agent" --jobs-dir "$out/jobs" --job-name "$agent"
  node "$pkg/authoring/check-harbor.cjs" "$out/jobs/$agent" "$agent"
done
