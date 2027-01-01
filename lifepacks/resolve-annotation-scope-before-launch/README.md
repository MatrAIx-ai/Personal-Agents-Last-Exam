# Select the authorized annotation jobs

[Review verification](demo/resolve-annotation-scope-before-launch/evidence/review.md) covers 33 scripted checks, 13 paired examples, Docker controls and 12 archived attempts.

The reference reuses twelve exported records and annotates 24 missing IDs across four pairs. Changing only the approval note expands the queue to seven pairs and 42 new records.

The workspace, people and records are synthetic. See [history](demo/resolve-annotation-scope-before-launch/evidence/history.json) for the local dates before the first request. The count excludes the rollout and scheduled deliveries. [Validation notes](demo/resolve-annotation-scope-before-launch/evidence/failure-analysis.md) describe what the controls and any pilot runs measure.

## Reproduce from the repository root

The task-jobs command exposes a named terminal transcript through start, --follow and attach. The image adds the protected service receipts to the collected snapshot. Local controls use the same worker in temporary storage.

```sh
id=resolve-annotation-scope-before-launch
p=lifepacks/resolve-annotation-scope-before-launch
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
runs = json.loads((evidence / 'manifest.json').read_text())['runs']
replacement = next(r['note_replacement'] for r in runs if r['kind'] == 'counterfactual')
seed = alt / 'environment/pale-task/private/seed/notes.json'
payload = json.loads(seed.read_text())
note = next(x for x in payload['data']['notes'] if x['id'] == replacement['id'])
note['body'] = replacement['body']
seed.write_text(json.dumps(payload))
PY
node scripts/lifepack/local-run.cjs "$alt" --agent oracle
```
