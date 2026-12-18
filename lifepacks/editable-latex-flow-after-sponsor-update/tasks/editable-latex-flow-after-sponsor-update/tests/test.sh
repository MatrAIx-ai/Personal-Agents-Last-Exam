#!/bin/bash
set -euo pipefail
TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
mkdir -p "$LOG_DIR"
# TeX executes as UID1001, never as the verifier owner. Protect private tests,
# state and semantic judging evidence before starting the untrusted compiler.
if [ "$(id -u)" = 0 ]; then
 chmod -R go-rwx "$TESTS_DIR"
 chmod go-rwx "$STATE"
 chmod go-rwx "$LOG_DIR"
fi
cp "$STATE" "$LOG_DIR/state.json"
node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/state.json" "$LOG_DIR"
