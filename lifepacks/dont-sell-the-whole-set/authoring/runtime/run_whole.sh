#!/usr/bin/env bash
set -euo pipefail
umask 022
export PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")"
export PYTHONPATH="$PWD"
root=$1
jobs=$2
tag=$3
kind=$4
agent=$5
[[ "$SLURM_JOB_PARTITION" == cpu || "$SLURM_JOB_PARTITION" == gpuworker ]]
[[ "$SLURM_JOB_QOS" == cpu && -z "${SLURM_JOB_GPUS:-}" && "${SLURM_GPUS_ON_NODE:-0}" == 0 ]]
test ! -e "$jobs/$tag"
extra=()
if [[ "$agent" == pale_agent:* ]]; then extra=(-m openai/gpt-6.2-astra); fi
python metered_harbor.py run --no-force-build -p "$root/$kind" -a "$agent" "${extra[@]}" --jobs-dir "$jobs" --job-name "$tag"
python - "$jobs/$tag" <<'PY'
import json,sys,pathlib
p=pathlib.Path(sys.argv[1])
res,=p.glob("*/result.json")
r=json.loads(res.read_text())
if r["exception_info"]: raise RuntimeError(str(r["exception_info"])[:700])
f=sorted(p.rglob("reward.json"))[-1]
print(json.loads(f.read_text()))
PY
