#!/usr/bin/env bash
set -euo pipefail
task="${PALE_TASK:-$(cd "$(dirname "$0")/.." && pwd)}"
run="${PALE_RUN_DIR:?provide the PALE execution record}"
out="${PALE_VERIFIER_DIR:-/logs/verifier}"
mkdir -p "$out"
python3 "$task/context/runner.py" grade "$run" --task "$task" --reward "$out/reward.json"
cp "$run/grade.json" "$out/grade.json"
