#!/bin/sh
set -eu
: "${PALE_RUN:?set to an existing trusted run directory containing trace.json and assessment.json}"
export PALE_VERIFIER_LOG="${PALE_VERIFIER_LOG:-/logs/verifier}"
exec python3 "$(dirname "$0")/test_outcomes.py" "$PALE_RUN"
