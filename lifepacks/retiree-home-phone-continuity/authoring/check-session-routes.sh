#!/bin/bash
set -euo pipefail
# From the LifePack root, supply the unhinted build, its image, a fresh output path and route.
base=$(realpath "$1")
image=$2
out=$(realpath -m "$3")
mode=$4
case "$mode" in reference|delay|refund|late|early|app|role|cordless|temporary|duplicate|no-test|no-receipt) ;; *) exit 2;; esac
mkdir "$out"
stage="$out/stage"
mkdir "$stage"
cp authoring/route-client.cjs "$stage/"
python3 - "$base" "$stage" <<'PY'
import json,sys,tomllib
from pathlib import Path

base,stage=map(Path,sys.argv[1:])
servers=tomllib.loads((base/'task.toml').read_text())['environment']['mcp_servers']
commands={}
for s in servers:
    assert s['command']=='pale-mcp' and s['args']==[s['name']]
    commands[s['name']]={'command':'pale-mcp','args':s['args']}
assert sorted(commands)==['chat','files','homelink','mail','messages','notes','tasks']
(stage/'commands.json').write_text(json.dumps(commands))
src=Path('tasks/retiree-home-phone-continuity/solution/reference.cjs').read_text()
for i in range(1,5):
    step=base/'steps'/f's{i}'
    assert (step/'solution/reference/reference.cjs').read_text()==src
    (stage/f's{i}.json').write_bytes((step/'workdir/.pale-step.json').read_bytes())
module="path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs')"
assert src.count(module)==1
(stage/'exercise.cjs').write_text(src.replace(module,"'./route-client.cjs'"))
PY
chmod 755 "$stage"
chmod 644 "$stage"/*
id=$(docker run -d --rm --network none --hostname phonetest --add-host phonetest:127.0.0.1 --user agent -v "$stage:/tmp/probe:ro" "$image" sleep 1200)
trap 'docker stop -t 1 "$id" >/dev/null' EXIT
for step in s{1..4};do
  docker exec --user agent "$id" sh -ec "pale-session </tmp/probe/$step.json >/dev/null"
  docker exec --user agent -e PALE_SOLUTION_VARIANT="$mode" "$id" node /tmp/probe/exercise.cjs "$step" >> "$out/actions.jsonl"
  docker exec --user root "$id" node /opt/pale-task/pale-task.cjs snapshot /var/pale/collect/state.json
  docker exec --user root "$id" cat /var/pale/collect/state.json > "$out/$step.json"
  echo "$mode $step"
done
