#!/bin/sh
set -eu
run=${PALE_RUN_DIR:?}
out=${PALE_VERIFIER_DIR:-/logs/verifier}
pale-run verify "$run"
mkdir -p "$out"
pale-run state "$run" --out "$out/state.json"
exec python3 "$(dirname "$0")/grade_state.py" "$run" "$out"
