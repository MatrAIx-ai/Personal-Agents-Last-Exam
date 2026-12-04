#!/bin/bash
# Reference solution, one session per call: solve.sh SESSION_ID (s1 .. s4).
# It replays solution/plans/reference.plan.json through the evaluated agent's own connections (pale-mcp).
# PALE_SOLUTION_VARIANT selects another plan from variants.json (used by local-run.cjs --check).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/replay.cjs" "$1"
