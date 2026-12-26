#!/bin/bash
set -euo pipefail
exec node "$(dirname "$0")/grade.cjs" "${PALE_STATE_FILE:-/var/pale/collect/state.json}" "${PALE_LOG_DIR:-/logs/verifier}"
