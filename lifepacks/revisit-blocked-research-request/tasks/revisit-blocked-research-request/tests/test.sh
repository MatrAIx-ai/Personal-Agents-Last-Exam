#!/bin/bash
set -euo pipefail

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"

if [ ! -f "$STATE" ]; then
  echo "test.sh: no Harbor state snapshot at $STATE" >&2
  exit 1
fi

mkdir -p "$LOG_DIR"
cp "$STATE" "$LOG_DIR/state.json"
node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/state.json" "$LOG_DIR"
