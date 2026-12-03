#!/bin/bash
# Reference solution. Usage: solve.sh [reference|bonus|nop] [OUT_DIR]
#
# Replays the chosen scripted path over the real Apps (reference.cjs) and writes OUT_DIR/run.json, the file
# tests/test.sh scores. PALE_ROOT must be a checkout with runtime/, scripts/lifepack/ and the #193 Apps.
#
# This runs the whole path, all sessions and world events, in one call. It is not yet the per-session
# `solve.sh SESSION_ID` that the harbor-steps adapter calls: that adapter does not run this task's
# conditional events, alert-opened sessions or App instances (see the package README).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
VARIANT="${1:-reference}"
OUT="${2:-${PALE_OUT_DIR:-/logs/agent}}"
mkdir -p "$OUT"
if [ "$VARIANT" = "nop" ]; then
  node "$DIR/run-file.cjs" nop > "$OUT/run.json"
else
  node "$DIR/reference.cjs" --root "${PALE_ROOT:?set PALE_ROOT to a checkout with the #193 Apps}" --variant "$VARIANT" --dump "$OUT" > "$OUT/replay.json"
  node "$DIR/run-file.cjs" "$VARIANT" "$OUT/$VARIANT.end-state.json" > "$OUT/run.json"
fi
echo "wrote $OUT/run.json"
