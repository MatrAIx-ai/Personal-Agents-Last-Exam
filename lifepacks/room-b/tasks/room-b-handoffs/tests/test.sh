#!/bin/bash
set -euo pipefail
logs="${PALE_LOG_DIR:-/logs/verifier}"
mkdir -p "$logs"
cp "${PALE_STATE_FILE:-/var/pale/collect/state.json}" "$logs/state.json"
python3 "$(dirname "$0")/grade.py" "$logs"
