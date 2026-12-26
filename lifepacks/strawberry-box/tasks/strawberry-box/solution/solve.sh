#!/usr/bin/env bash
set -euo pipefail
task="${PALE_TASK:-$(cd "$(dirname "$0")/.." && pwd)}"
exec python3 -B "$task/context/runner.py" replay "$task" --approach "${1:-reference}" --out "${PALE_OUT:-/logs/agent/pale}"
