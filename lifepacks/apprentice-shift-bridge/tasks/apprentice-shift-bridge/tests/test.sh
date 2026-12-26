#!/bin/bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
mkdir -p "$LOG_DIR"
cp "$STATE" "$LOG_DIR/state.json"
node "$DIR/test_outcomes.cjs" "$LOG_DIR/state.json" "$LOG_DIR"
