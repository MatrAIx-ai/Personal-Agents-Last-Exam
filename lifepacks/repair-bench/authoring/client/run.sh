#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
dir=$PWD
work=$(cat scratch)
bin=$(cat ../development/build-dir)/venv/bin
job=$1
dst=$2
mode=$3
test ! -d "$work/jobs/$job"
cd "$work"
export PYTHONPATH="$dir" PYTHONDONTWRITEBYTECODE=1
exec env -u OPENAI_API_KEY -u CODEX_API_KEY -u OPENAI_BASE_URL -u OPENAI_API_BASE -u CODEX_HOME -u ANTHROPIC_API_KEY -u CODEX_AUTH_JSON_PATH -u CODEX_FORCE_AUTH_JSON PALE_MODE="$mode" timeout 1500 "$bin/harbor" run -p "$dst" -a local_codex:LocalCodex -m openai/gpt-6-astra --jobs-dir "$work/jobs" --job-name "$job" -r 0 -q
