#!/bin/bash
# Verifier entry point (harbor-steps adapter). Scores the state snapshot taken after the session that just ended
# and writes Harbor's reward.json plus outcome.json and the state copy. It does not touch the Apps.
# The scoring code is Python (3.9+, standard library); the image installs python3 for it.
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
mkdir -p "$LOG_DIR"

if [ ! -f "$STATE" ]; then
  echo "test.sh: no state snapshot at $STATE" >&2
  exit 1
fi
cp "$STATE" "$LOG_DIR/state.json"
# Use the first Python that is 3.9 or newer (PALE_PYTHON overrides; the host check may have an older python3).
PY=""
for c in "${PALE_PYTHON:-}" python3 python3.12 python3.11 python3.10 python3.9; do
  [ -n "$c" ] && command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(sys.version_info < (3, 9))' 2>/dev/null && { PY="$c"; break; }
done
if [ -z "$PY" ]; then echo "test.sh: Python 3.9 or newer is required" >&2; exit 1; fi
PYTHONDONTWRITEBYTECODE=1 "$PY" "$TESTS_DIR/test_outcomes.py" "$LOG_DIR/state.json" "$LOG_DIR"
