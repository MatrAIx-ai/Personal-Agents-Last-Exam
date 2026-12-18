#!/bin/sh
set -eu
task=${PALE_TASK:-$(cd "$(dirname "$0")/.." && pwd)}
run=${PALE_RUN_DIR:?set PALE_RUN_DIR}
out=${PALE_VERIFIER_DIR:-/logs/verifier}
pale-run verify "$run"
exec node "$task/tests/verify.cjs" "$task" "$run" "$out"
