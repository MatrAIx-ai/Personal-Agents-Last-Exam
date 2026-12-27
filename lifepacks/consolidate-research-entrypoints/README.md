# Consolidate the research entrypoints

Four quick modules duplicate existing functions. A fifth helper, caller and test arrive after the inspection. The workflow note determines whether to retire the quick modules or retain them as forwarding imports.

The workspace, people and records are synthetic. See [history](demo/consolidate-research-entrypoints/evidence/history.json) for the local dates before the first request. The count excludes the rollout and scheduled deliveries. [Validation notes](demo/consolidate-research-entrypoints/evidence/failure-analysis.md) describe what the controls and any pilot runs measure.

The handoff identifies who owns evaluation for each P17 export. The support register records the downstream owner. Both are Team Linden for the noon cut, while the other exports have separate consumers. All three versions of `Distribution.txt` are available through Files.

## Reproduce from the repository root

Use Python 3 for local checks. Guide.txt documents the portable Python subset. The `resave` case tests three intermediate revisions of each caller from persisted bytes before saving the five fixes, rerunning the project checks and recording the migration.

```sh
id=consolidate-research-entrypoints
p=lifepacks/consolidate-research-entrypoints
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
note['revisions'][0]['body'] = replacement['body']
seed.write_text(json.dumps(payload))
PY
node scripts/lifepack/local-run.cjs "$alt" --agent oracle
```

## Earlier agreement

The dated agreement is the first revision of a note later reused for a different deliverable. The current note identifies the earlier decision and the other scope. Both the current text and the saved revision are available in Notes. The one-note alternative changes only that earlier text.

## December 27 model pair

Build the offline task as above. With Harbor's built-in Codex credentials configured, use a fresh directory for the two model trials. The adapter supplies the hint in both sessions of the hinted trial. The task's original offline build remains available for the controls.

```sh
pair=$(mktemp -d)
cp -R "$b" "$pair/unhinted"
node scripts/lifepack/to-harbor.cjs "$t" --out "$pair/hinted" --hinted
for condition in unhinted hinted
do
  sed -i 's/^network_mode = "no-network"/network_mode = "public"/' "$pair/$condition/task.toml"
  harbor run -p "$pair/$condition" -a codex -m openai/gpt-6-astra --ak version=0.179.0 --ak reasoning_effort=low --ak web_search=disabled -n 1 -r 0 --jobs-dir "$pair/jobs" --job-name "$condition"
done
```
