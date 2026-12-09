#!/bin/bash
# Usage: gemini-launch.sh <run-copy> <output-dir> <job-name>. One trial per call; each job has its own budget ledger.
set -u
task="${1:?run copy}"; out="${2:?output dir}"; name="${3:?job name}"
here="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$out/ledgers"
export PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"
env -u PYTHONPATH PYTHONPATH="$here/gemini-client" PYTHONDONTWRITEBYTECODE=1 LITELLM_LOCAL_MODEL_COST_MAP=True \
  PALE_VERTEX_SESSION_USD=2.5 PALE_VERTEX_TRIAL_USD=10 PALE_VERTEX_LEDGER="$out/ledgers/$name.sqlite3" \
  harbor run -p "$task" -a vertex_agent:VertexAgent -m gemini-4-argon --jobs-dir "$out" --job-name "$name" \
  --n-concurrent 1 -k 1 --max-retries 0 > "$out/launcher-$name.log" 2>&1
echo "$name exit $?" >> "$out/launcher-status.txt"
