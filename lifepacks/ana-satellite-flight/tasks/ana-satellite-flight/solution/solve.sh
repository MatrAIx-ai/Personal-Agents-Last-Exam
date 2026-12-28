#!/bin/bash
# Reference solution entry point for ana-satellite-flight. Usage: solve.sh SESSION_ID
# Runs as the agent account using only permitted MCP connections (see reference.cjs).
# PALE_SOLUTION_VARIANT selects alternative/negative paths from variants.json.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/reference.cjs" "$1"
