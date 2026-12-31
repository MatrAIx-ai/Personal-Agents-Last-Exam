#!/bin/bash
# Verifier entry point. Scores the runner's final state (every App's snapshot with its audit log, the chat, the
# applied world events and the calendar after each session) and writes Harbor's reward file plus item-level results.
# It does not touch the Apps.
#   PALE_STATE_FILE  the run's final-state.json (default /var/pale/collect/final-state.json)
#   PALE_LOG_DIR     output directory (default /logs/verifier)
# The LLM judge needs CLAUDE_CLI, PALE_AGENT_IMAGE and a credential (see judge.cjs); PALE_JUDGE_CACHE reuses
# recorded judgments.
set -uo pipefail
TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/final-state.json}"
mkdir -p "$LOG_DIR"
if [ ! -f "$STATE" ]; then
  echo "test.sh: no state at $STATE" >&2
  exit 1
fi
node "$TESTS_DIR/test_outcomes.cjs" "$STATE" "$LOG_DIR"
