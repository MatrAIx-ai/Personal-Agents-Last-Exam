#!/bin/bash
set -euo pipefail
SOLUTION_DIR="$(cd "$(dirname "$0")" && pwd)"
exec node "$SOLUTION_DIR/reference.cjs" "${1:?session id is required}"
