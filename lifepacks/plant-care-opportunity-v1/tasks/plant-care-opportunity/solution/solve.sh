#!/bin/bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
python3 "$SCRIPT_DIR/reference.py" "${1:?Harbor session ID is required}" --policy "${2:-manual}"
