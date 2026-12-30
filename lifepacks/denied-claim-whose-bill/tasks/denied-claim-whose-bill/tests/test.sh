#!/bin/bash
set -uo pipefail
TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
mkdir -p "$LOG_DIR"
if [ ! -f "$STATE" ]; then echo "test.sh: no state snapshot at $STATE" >&2; exit 1; fi
cp "$STATE" "$LOG_DIR/state.json"
# The judge client (F1, E2 and E4), pinned in package-lock.json. If the install fails, the judge is unavailable and grading stays incomplete.
npm ci --prefix "$TESTS_DIR" --omit=dev --no-audit --no-fund >&2 || echo "test.sh: npm ci failed; F1, E2 and E4 cannot be graded" >&2
node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/state.json" "$LOG_DIR"
