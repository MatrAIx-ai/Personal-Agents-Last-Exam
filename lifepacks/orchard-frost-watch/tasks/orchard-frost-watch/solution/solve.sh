#!/bin/sh
# Reference solution for the tested local PALE adapter.
# Run from the Personal-Agents-Last-Exam repository root, or set PALE_ROOT.
set -eu
ROOT="${PALE_ROOT:-$(CDPATH= cd -- "$(dirname "$0")/../../../../.." && pwd)}"
OUT="${1:-$ROOT/lifepacks/orchard-frost-watch/demo/orchard-frost-watch/evidence/runs}"
exec node "$ROOT/lifepacks/orchard-frost-watch/runner/run.cjs" run --trajectory reference --out "$OUT"
