#!/bin/bash
# Verifier entry point. Scores one snapshot of every App instance and the chat, and writes Harbor's reward file
# plus the item-level results. It does not touch the Apps. The snapshot is taken in the agent's container after
# each session, and Harbor places it at the same path in the verifier's own container; the score of the task is
# the one after session 3.
# Scoring code: run-from-state.cjs, test_outcomes.cjs and grader.cjs (Node.js), instead of test_outcomes.py.
# The grader applies the same user model as the simulated users (user-model.cjs, a generated copy).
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
