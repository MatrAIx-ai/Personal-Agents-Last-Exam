#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
logs=${PALE_LOG_DIR:-/logs/verifier}
snapshot=${PALE_STATE_FILE:-/var/pale/collect/state.json}
mkdir -p "$logs"
if ! [ "$snapshot" -ef "$logs/state.json" ]; then
  cp "$snapshot" "$logs/state.json" || { rm -f "$logs/reward.json" "$logs/reward.txt" "$logs/outcome.json"; exit 1; }
fi
node "$here/test_outcomes.cjs" "$snapshot" "$logs"
