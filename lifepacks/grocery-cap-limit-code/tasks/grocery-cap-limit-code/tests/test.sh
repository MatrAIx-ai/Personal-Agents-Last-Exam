#!/bin/sh
set -eu
HERE=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
if [ -n "${STATE_JSON:-}" ]; then
  OUT=$(dirname "$STATE_JSON")/reward.json
  if [ -d /logs/verifier ]; then OUT=/logs/verifier/reward.json; fi
  OUT=${REWARD_JSON:-$OUT}
  mkdir -p "$(dirname "$OUT")"
  exec python3 "$HERE/test_outcomes.py" --state "$STATE_JSON" --out "$OUT"
fi
STATE=${PALE_STATE_FILE:-/var/pale/collect/state.json}
if [ -f "$STATE" ] || [ -n "${PALE_STATE_FILE:-}" ] || [ -d /logs/verifier ]; then
  LOGS=${PALE_LOG_DIR:-/logs/verifier}
  mkdir -p "$LOGS"
  cp "$STATE" "$LOGS/state.json"
  exec python3 -B "$HERE/harbor.py" "$STATE" "$LOGS"
fi
exec python3 "$HERE/test_outcomes.py" --check-arithmetic
