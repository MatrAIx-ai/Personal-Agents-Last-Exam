#!/bin/bash
# Reference solution entry point for dispute-hvac-co-after-kiln-panel-add.
# Usage: solve.sh SESSION_ID
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/reference.cjs" "$1"
