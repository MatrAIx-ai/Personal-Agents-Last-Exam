#!/bin/bash
set -euo pipefail
umask 022
pack=$(cd "$(dirname "$0")/.." && pwd)
repo=$(cd "$pack/../.." && pwd)
tools="$repo/scripts/lifepack"
task="$pack/tasks/the-misleading-speedup"
dest=$(realpath -m "$1")
test ! -e "$dest"
mkdir -m700 "$dest"
mkdir "$dest/jobs"
for kind in plain hinted probe; do
  flags=()
  if [[ $kind != plain ]];then flags+=(--"$kind");fi
  node "$tools/to-harbor.cjs" "$task" --out "$dest/$kind" "${flags[@]}"
  if [[ $kind == hinted ]]; then continue; fi
  img=localhost/pale-speed:review-${SLURM_JOB_ID:-local}-$$-$kind
  sed -i "/^\\[environment\\]/a docker_image = \"$img\"" "$dest/$kind/task.toml"
  chmod -R a+rX "$dest/$kind"
  podman build --quiet -t "$img" "$dest/$kind/environment"
done
run_control() {
  local job=$1 kind agent
  kind=plain
  agent=oracle
  if [[ $job == probe ]]; then kind=probe; fi
  if [[ $job == nop ]]; then agent=nop; fi
  harbor run --no-force-build -p "$dest/$kind" -a "$agent" --jobs-dir "$dest/jobs" --job-name "$job" > "$dest/$job.log" 2>&1
  python - "$dest/jobs/$job" "$job" <<'PY'
import json,sys
from pathlib import Path
root=Path(sys.argv[1])
trial,=root.glob('*/result.json')
r=json.loads(trial.read_bytes())
assert not r['exception_info'] and r['reward_valid'],r.get('exception_info')
scores=[json.loads(p.read_bytes()) for p in sorted(trial.parent.glob('steps/*/verifier/reward.json'))]
name=sys.argv[2]
assert len(scores)==2 and scores[0]['score']==0
if name=='probe':
 for s in ('s1','s2'):
  text=(trial.parent/f'steps/{s}/agent/oracle.txt').read_text()
  assert f'RESULT session {s}: 0 open' in text
else:
 assert scores[-1]['score']==(100 if name=='reference' else 0)
 assert scores[-1]['pass']==int(name=='reference')
print('PASS',name,scores,flush=True)
PY
}
pids=()
for name in probe reference nop; do
  run_control "$name" &
  pids+=("$!")
done
failed=0
for pid in "${pids[@]}";do wait "$pid" || failed=1;done
exit "$failed"
