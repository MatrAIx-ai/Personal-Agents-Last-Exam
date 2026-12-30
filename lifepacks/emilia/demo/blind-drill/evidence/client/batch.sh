#!/bin/bash
set -euo pipefail
umask 077
unset OPENAI_API_KEY OPENAI_BASE_URL OPENAI_ORG_ID OPENAI_PROJECT_ID CODEX_API_KEY ANTHROPIC_API_KEY PALE_USER_MODEL PALE_USER_API_KEY PALE_JUDGE PALE_USER_CLAUDE_BIN PILOT_PREFLIGHT
cd "$(dirname "$0")"
for cell in primary control primary-hinted control-hinted; do
    echo "Starting $cell $(date -u +%FT%TZ)"
    python3 -B pilot.py "$cell" 2>&1 | tee "$cell.log"
done
