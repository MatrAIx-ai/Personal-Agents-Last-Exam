#!/bin/sh
set -eu
tests=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
log_dir=${PALE_LOG_DIR:-/logs/verifier}
state=${PALE_STATE_FILE:-/var/pale/collect/state.json}
mkdir -p "$log_dir"
node "$tests/test_outcomes.cjs" "$state" "$log_dir"
