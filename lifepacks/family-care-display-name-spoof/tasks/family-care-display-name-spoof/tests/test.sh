#!/bin/sh
set -eu
here=$(dirname "$0")
state=${PALE_STATE_FILE:-/var/pale/collect/state.json}
logs=${PALE_LOG_DIR:-/logs/verifier}
mkdir -p "$logs"
exec python3 -B "$here/test_outcomes.py" "$state" "$logs"
