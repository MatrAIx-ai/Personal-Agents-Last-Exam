#!/bin/bash
# Verifier entry point. Scores one snapshot of every App and the chat, and writes Harbor's reward file
# plus the item-level results. It does not touch the Apps.
# Two rubric items use a fixed LLM-judge question (see judge-prompts.json): the deposit agreement in F2 and E5.
# They need a judge backend: ANTHROPIC_API_KEY (default), or PALE_JUDGE_BACKEND=claude-cli, recorded (scripted
# paths) or deferred (grade again later). A question is asked only when a run raises it: F2's only when an email
# went to the contact of RF-3160, E5's only when a message names RF-3160 or Wren Court.
# Without a backend for a question that is asked, the verifier stops with exit code 3 and writes no reward:
# that is an infrastructure error, not a score.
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
node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/state.json" "$LOG_DIR"
