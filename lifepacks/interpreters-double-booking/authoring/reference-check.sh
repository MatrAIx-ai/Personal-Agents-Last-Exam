#!/usr/bin/env bash
set -euo pipefail
dir=$(realpath "$1")
test "$(cat "$dir/mode")" = replay
unset PALE_AGENT_KEY_FILE PALE_JUDGE_KEY_FILE PALE_GATEWAY OPENAI_API_KEY WHOLE_JUDGE_API_KEY
p="$PWD/lifepacks/interpreters-double-booking"
export PALE_REFERENCE_REPLY="$p/demo/interpreters-double-booking/evidence/runs/ref3/judge.json"
export PYTHONPATH="$dir/client"
mkdir "$dir/jobs"
for agent in oracle nop;do
 python "$dir/client/metered_harbor.py" run --no-force-build -p "$dir/plain" -a "$agent" --jobs-dir "$dir/jobs" --job-name "$agent"
done
harbor run --no-force-build -p "$dir/probe" -a oracle --jobs-dir "$dir/jobs" --job-name probe
python - "$dir/jobs" <<'PY'
import json,sys
from pathlib import Path
def read(f):return json.loads(f.read_bytes())
for tag in ['oracle','nop','probe']:
 result,=Path(sys.argv[1],tag).glob('*/result.json')
 j=read(result)
 assert j['reward_valid'] and not j['exception_info']
 for sid in ('s1','s2'):
  d=result.parent/'steps'/sid
  assert read(d/'verifier/state.json')==read(d/'artifacts/pale-state.json')
  r=read(d/'verifier/reward.json')
  expected=70 if tag=='oracle' and sid=='s2' else 0
  assert r['score']==expected and r['pass']==int(expected==70)
  if tag=='probe':assert 'RESULT session '+sid+': 0 open' in (d/'agent/oracle.txt').read_text()
  else:assert read(d/'verifier/outcome.json')['profile']=='semantic'
  print(tag,sid,r['score'],'PASS')
PY
