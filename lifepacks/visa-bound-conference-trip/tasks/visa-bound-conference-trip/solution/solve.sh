#!/bin/bash
# Reference solution. Usage: solve.sh [reference|nop] [OUT_DIR]
#
# Writes OUT_DIR/run.json, the file tests/test.sh scores. Roomline's end state is made by the App itself;
# the flight (#69) and portal (#192) states and the judge verdicts are the reference values in the planned
# shapes (see reference-run.cjs). It writes the whole run in one call: it is not yet the per-session
# `solve.sh SESSION_ID` that the harbor-steps adapter calls (see the package README).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
VARIANT="${1:-reference}"
OUT="${2:-${PALE_OUT_DIR:-/logs/agent}}"
mkdir -p "$OUT"
node "$DIR/reference-run.cjs" "$VARIANT" > "$OUT/run.json"
echo "wrote $OUT/run.json"
