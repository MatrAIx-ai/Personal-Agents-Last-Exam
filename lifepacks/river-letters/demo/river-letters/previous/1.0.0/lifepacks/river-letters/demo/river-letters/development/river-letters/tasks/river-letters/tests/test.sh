#!/bin/sh
set -eu
exec python3 -B "$(dirname "$0")/test_outcomes.py" "${PALE_STATE_FILE:-/var/pale/collect/state.json}" "${PALE_LOG_DIR:-/logs/verifier}"
