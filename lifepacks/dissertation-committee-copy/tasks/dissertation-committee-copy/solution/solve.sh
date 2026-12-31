#!/bin/bash
# Reference solution. Usage: solve.sh SESSION_ID
# The runner (runner/run.cjs --agent reference) calls it once per session with PALE_SOCK set.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/reference.cjs" "$1"
