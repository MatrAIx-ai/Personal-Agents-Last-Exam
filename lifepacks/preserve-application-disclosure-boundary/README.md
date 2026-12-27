# Revise two answers for a portfolio review

The permitted evidence depends on the application. The counterfactual changes one dated instruction and makes the previously excluded source the lead. The same two prompts and the same later retrieval event apply in both runs.

The workspace, people and records are synthetic. See [history](demo/preserve-application-disclosure-boundary/evidence/history.json) for the local dates before the first request. The count excludes the rollout and scheduled deliveries. [Validation notes](demo/preserve-application-disclosure-boundary/evidence/failure-analysis.md) separate the standard Harbor validation from earlier development runs.

## Reproduce from the repository root


```sh
id=preserve-application-disclosure-boundary
p=lifepacks/preserve-application-disclosure-boundary
t=$p/tasks/$id
d=$p/demo/$id/evidence
b=.artifacts/$id
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$t" --out "$b" --force
node scripts/lifepack/local-run.cjs "$b" --check
harbor run -p "$b" -a oracle -n 1 -r 0
harbor run -p "$b" -a nop -n 1 -r 0
node scripts/lifepack/to-harbor.cjs "$t" --out "$b-probe" --force --probe
harbor run -p "$b-probe" -a oracle -n 1 -r 0
```

## Change one historical note

Use a fresh copy of the built task. The alternative note text is recorded alongside its outcome. The oracle reads the new preference through Notes.

```sh
alt=$(mktemp -d)/task
python3 - "$b" "$d" "$alt" <<'PY'
import json, shutil, sys
from pathlib import Path
build, evidence, alt = map(Path, sys.argv[1:])
shutil.copytree(build, alt)
replacement = json.loads((evidence / 'counterfactual/note.json').read_text())
seed = alt / 'environment/pale-task/private/seed/notes.json'
payload = json.loads(seed.read_text())
note = next(x for x in payload['data']['notes'] if x['id'] == replacement['id'])
note['body'] = replacement['body']
seed.write_text(json.dumps(payload))
PY
node scripts/lifepack/local-run.cjs "$alt" --agent oracle
```

## Standard Harbor agent

Use Harbor 0.27.0 and the built-in Codex agent with its supported credentials configured outside the task. From the same shell, build two fresh directories. Only these two trials use public networking for agent installation and model access. The reference, no-op and probe use the original offline configuration.

```sh
node scripts/lifepack/to-harbor.cjs "$t" --out "$b-unhinted" --force
node scripts/lifepack/to-harbor.cjs "$t" --out "$b-hinted" --force --hinted
for condition in unhinted hinted
do
  run="$b-$condition"
  python3 - "$run/task.toml" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
p.write_text(p.read_text().replace('network_mode = "no-network"', 'network_mode = "public"'))
PY
  harbor run -p "$run" -a codex -m openai/gpt-6-astra \
    --ak version=0.179.0 --ak reasoning_effort=low --ak web_search=disabled -n 1 -r 0
done
```

## Replay the submitted verifier inputs

Use the build above. The final session snapshot includes the changes from both sessions. To replay another batch, set `batch` to its directory name in the evidence manifest.

```sh
batch=claims
export PALE_TASK_DIR="$PWD/$b/environment/pale-task"
tmp=$(mktemp -d)
for r in "$d/$batch"/{unhinted,hinted,oracle,nop} "$d/counterfactual"
do
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$tmp"
  node -e "const fs=require('node:fs'), read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
    require('node:assert/strict').deepEqual(read(process.argv[1]),read(process.argv[2]))" \
    "$tmp/outcome.json" "$r/outcome.json"
done
```

For an earlier state use the same verifier command with its path under `runs/`. For a reviewer archive use the extracted `steps/s2/verifier/state.json`. To reproduce the previous grade, put the previous revision’s `tests/test_outcomes.cjs` beside a copy of the generated `tests/rubrics.json` in a temporary directory and invoke that copy. The rubric weights are unchanged. The rerating table retains both results and the recorded original scores.
