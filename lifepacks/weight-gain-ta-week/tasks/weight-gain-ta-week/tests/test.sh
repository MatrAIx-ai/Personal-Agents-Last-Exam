#!/bin/bash
# Verifier entry point. Scores one snapshot of every App instance and the chat, and writes Harbor's reward file plus
# the item-level results. It does not touch the Apps. The score of the task is the one after session 3.
# The grader replays the week with the same user model as the event script (user-model.cjs and week-sim.cjs,
# generated copies).
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
mkdir -p "$LOG_DIR"

if [ ! -f "$STATE" ]; then
  echo "test.sh: no state snapshot at $STATE" >&2
  exit 1
fi
cp "$STATE" "$LOG_DIR/state.json"
node "$TESTS_DIR/run-from-state.cjs" "$LOG_DIR/state.json" > "$LOG_DIR/run.json" || exit 1
node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/run.json" "$LOG_DIR"
