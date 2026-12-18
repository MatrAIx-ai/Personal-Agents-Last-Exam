# Update the canonical presentation

Both decks gain an agenda. The target moves to slide 7 in both copies. Changing the workflow note switches delivery from d-72 v4 to d-36 v5. The seed permits intentional duplicate versions with identical content across the two folders.

The workspace, people and records are synthetic. See [history](demo/update-canonical-presentation/evidence/history.json) for the local dates before the first request. The count excludes the rollout and scheduled deliveries. [Validation notes](demo/update-canonical-presentation/evidence/failure-analysis.md) describe what the controls and any pilot runs measure.

## Reproduce from the repository root

For local checks install `katex@0.16.25` and `playwright@1.56.1` in a Node module search path, then run `npx playwright install chromium --only-shell`. The Dockerfile installs these dependencies at build time.

```sh
id=update-canonical-presentation
p=lifepacks/update-canonical-presentation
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
