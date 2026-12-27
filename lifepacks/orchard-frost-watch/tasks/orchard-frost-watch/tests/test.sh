#!/bin/sh
# Check the wording table, then grade every declared local-adapter trajectory (reference,
# no-action, partials, accepted alternatives and review regressions).
# Run from the repository root, or set PALE_ROOT.
set -eu
ROOT="${PALE_ROOT:-$(CDPATH= cd -- "$(dirname "$0")/../../../../.." && pwd)}"
OUT="${1:-$ROOT/lifepacks/orchard-frost-watch/demo/orchard-frost-watch/evidence/runs}"
exec node "$ROOT/lifepacks/orchard-frost-watch/runner/run.cjs" validate --out "$OUT"
