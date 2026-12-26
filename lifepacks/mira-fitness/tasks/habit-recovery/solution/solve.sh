#!/bin/sh
set -eu
: "${PALE_RUN:?set to a NEW run directory}"
exec python3 "$(dirname "$0")/../../../runner/run.py" "$PALE_RUN" --agent reference "$@"
