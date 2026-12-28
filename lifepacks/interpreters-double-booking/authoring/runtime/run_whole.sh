#!/usr/bin/env bash
set -euo pipefail
umask 022
cd "$(dirname "$0")"
export PYTHONPATH="$PWD"
root=$1
jobs=$2
tag=$3
export PALE_RUN_ID="$tag"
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
assert r['reward_valid'], 'Invalid or interrupted trial'
assert len(list(res.parent.glob('steps/*/verifier/reward.json')))==2
for k in ('s1','s2'):
 step=res.parent/'steps'/k
 assert json.loads((step/'artifacts/pale-state.json').read_bytes())==json.loads((step/'verifier/state.json').read_bytes())
 assert json.loads((step/'verifier/outcome.json').read_bytes())['profile']=='semantic'
f=res.parent/'steps/s2/verifier/reward.json'
print(json.loads(f.read_text()))
PY
