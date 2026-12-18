#!/usr/bin/env bash
set -euo pipefail
task="${PALE_TASK:-$(cd "$(dirname "$0")/.." && pwd)}"
adapter="${MEMORIAL_ADAPTER:-$task/../../adapter}"
run="${PALE_RUN_DIR:?provide the PALE execution record}"
out="${PALE_VERIFIER_DIR:-/logs/verifier}"
mkdir -p "$out"
python3 "$adapter/run.py" grade "$run" --task "$task" --reward "$out/reward.json"
cp "$run/grade.json" "$out/grade.json"
