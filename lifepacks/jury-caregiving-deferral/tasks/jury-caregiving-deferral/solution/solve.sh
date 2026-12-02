#!/bin/bash
# Reference solution. Usage: solve.sh SESSION_ID
# PALE_SOLUTION_VARIANT selects one of the replay paths in variants.json (default: reference).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/reference.cjs" "$1"
