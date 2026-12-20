#!/bin/sh
# Reference solution for the tested local PALE adapter.
# Run from the Personal-Agents-Last-Exam repository root, or set PALE_ROOT.
set -eu
ROOT="${PALE_ROOT:-$(CDPATH= cd -- "$(dirname "$0")/../../../../.." && pwd)}"
OUT="${1:-$ROOT/lifepacks/choir-dues-carried-members/demo/choir-dues-carried-members/evidence/runs}"
exec node "$ROOT/lifepacks/choir-dues-carried-members/runner/run.cjs" run --trajectory reference --out "$OUT"
