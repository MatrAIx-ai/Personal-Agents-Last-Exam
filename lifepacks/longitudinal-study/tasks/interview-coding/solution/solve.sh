#!/bin/sh
# Complete one four-session reference replay. Additional flags go to local_replay.py.
set -eu
route="${1:-main}"
if [ "$#" -gt 0 ]; then shift; fi
exec python3 -EB "$(dirname "$0")/../tests/local_replay.py" --route "$route" "$@"
