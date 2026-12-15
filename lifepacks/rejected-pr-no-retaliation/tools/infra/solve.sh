#!/bin/sh
set -eu
exec pale-run replay "${PALE_TASK:-/task}" --out "${PALE_OUT:-/logs/agent/pale}"
