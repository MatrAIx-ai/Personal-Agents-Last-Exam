#!/bin/bash
set -euo pipefail
log="${PALE_LOG_DIR:-/logs/verifier}"
mkdir -p "$log"
cp "${PALE_STATE_FILE:-/var/pale/collect/state.json}" "$log/state.json"
node "$(dirname "$0")/test_outcomes.cjs" "$log/state.json" "$log"
