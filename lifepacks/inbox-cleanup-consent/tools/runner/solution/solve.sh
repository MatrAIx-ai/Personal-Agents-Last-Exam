#!/bin/sh
set -eu
infra=${PALE_INFRA:-/pale}
task=${PALE_TASK:-$(cd "$(dirname "$0")/.." && pwd)}
export PYTHONPATH="$infra/runner/src:$infra/user-sim/src"
exec "$infra/.venv/bin/python" "$task/solution/replay.py" "$task" "${PALE_OUT:?set PALE_OUT}" "${1:-reference}" "${2:-}"
