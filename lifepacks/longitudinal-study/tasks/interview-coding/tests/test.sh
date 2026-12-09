#!/bin/sh
set -eu
exec python3 -EB "$(dirname "$0")/local_replay.py" --verify "${1:-/var/pale/collect/state.json}" --reward-dir "${2:-/logs/verifier}"
