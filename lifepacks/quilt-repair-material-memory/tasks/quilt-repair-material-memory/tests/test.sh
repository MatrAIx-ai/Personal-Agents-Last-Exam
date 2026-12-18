#!/bin/bash
set -euo pipefail
TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
node "$TESTS_DIR/runner-outcomes.cjs" "$STATE" "$LOG_DIR"
