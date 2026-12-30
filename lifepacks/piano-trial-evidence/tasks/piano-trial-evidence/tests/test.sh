#!/bin/bash
set -euo pipefail
node "$(dirname "$0")/outcome.cjs" "${PALE_STATE_FILE:-/var/pale/collect/state.json}" "${PALE_LOG_DIR:-/logs/verifier}"
