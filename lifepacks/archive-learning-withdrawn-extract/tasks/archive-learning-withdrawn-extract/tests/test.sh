#!/bin/bash
set -euo pipefail
TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
mkdir -p "$LOG_DIR"
node "$TESTS_DIR/test_outcomes.cjs" "$STATE" "$LOG_DIR"
