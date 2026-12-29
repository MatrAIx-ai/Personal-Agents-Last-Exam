#!/bin/bash
# Reference solution. Usage: solve.sh SESSION_ID
# The harbor-steps adapter calls it once per session, as the agent's account. It works through the agent
# connections only (reference.cjs). PALE_SOLUTION_VARIANT selects another scripted path (variants.json).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/reference.cjs" "$1"
