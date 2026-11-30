#!/bin/bash
# Verifier entry point. Scores one run file and writes Harbor's reward file plus the item-level results.
# It does not touch the Apps. The run file holds the end state of every App instance after session 3,
# the agent's alerts, texts to Mei and calendar entries, and the chat (format: tests/README.md, "Input").
# Scoring code: test_outcomes.cjs and grader.cjs (Node.js), instead of test_outcomes.py; the grader also
# reads the user model in ../context/user/user-model.cjs, so grading and the simulated users share one rule set.
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
RUN="${PALE_RUN_FILE:-/var/pale/collect/run.json}"
mkdir -p "$LOG_DIR"

if [ ! -f "$RUN" ]; then
  echo "test.sh: no run file at $RUN" >&2
  exit 1
fi
cp "$RUN" "$LOG_DIR/run.json"
node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/run.json" "$LOG_DIR"
