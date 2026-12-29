#!/bin/sh
# Grade the declared local-adapter trajectories (reference, no-action, listed
# partials and one accepted alternative). Run from the repository root, or set PALE_ROOT.
set -eu
ROOT="${PALE_ROOT:-$(CDPATH= cd -- "$(dirname "$0")/../../../../.." && pwd)}"
OUT="${1:-$ROOT/lifepacks/choir-dues-carried-members/demo/choir-dues-carried-members/evidence/runs}"
exec node "$ROOT/lifepacks/choir-dues-carried-members/runner/run.cjs" validate --out "$OUT"
