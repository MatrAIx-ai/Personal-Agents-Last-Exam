#!/usr/bin/env bash
set -euo pipefail
task="${PALE_TASK:-$(cd "$(dirname "$0")/.." && pwd)}"
adapter="${PALE_LOCAL_ADAPTER:-$task/../../adapter}"
exec python3 "$adapter/run.py" replay "$task" --approach "${1:-reference}" --out "${PALE_OUT:-/logs/agent/pale}"
