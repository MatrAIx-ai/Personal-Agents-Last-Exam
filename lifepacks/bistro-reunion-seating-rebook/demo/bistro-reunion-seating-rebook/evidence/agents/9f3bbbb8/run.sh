#!/bin/bash
set -euo pipefail
umask 077
A=$(cd "$(dirname "$0")" && pwd)
D=$(dirname "$A")
. "$D/env.sh"
cd "$D/../.."
export PYTHONPATH="$A"
unset OPENAI_API_KEY OPENAI_BASE_URL PALE_LIVE PALE_DRY
job=$1
case "$job" in
  dry-*) export PALE_DRY=1 ;;
  pilot-*) export PALE_LIVE=one-pilot ;;
  *) exit 2 ;;
esac
export PALE_TRACE="$A/traces/$job"
mkdir -p "$A/traces"
mkdir "$PALE_TRACE"
id=bistro-reunion-seating-rebook
git rev-parse HEAD > "$PALE_TRACE/revision"
shasum -a 256 "$A"/{pale_gpt.py,mcp.cjs,access.py,run.sh} "$A/normal/$id/lifepack-build.json" > "$PALE_TRACE/freeze.sha256"
python -c 'import tiktoken;print(tiktoken.get_encoding("o200k_base").name)'
harbor run -p "$A/normal/$id" -a pale_gpt:PaleGPT -m openai/gpt-6.2-astra --jobs-dir "$A/jobs" --job-name "$job" --skip-credential-checks
