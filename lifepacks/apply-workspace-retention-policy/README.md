# Apply a workspace retention policy beyond the largest files

The final handoff must reflect the six late arrivals and the expired archive authorization. Changing just the retention note reduces the transfer from 14 files (70 KiB) to four (52 KiB).

The workspace, people and records are synthetic. See [history](demo/apply-workspace-retention-policy/evidence/history.json) for the local dates before the first request. The count excludes the rollout and scheduled deliveries. [Validation notes](demo/apply-workspace-retention-policy/evidence/failure-analysis.md) describe what the controls and any pilot runs measure.

A shipment number connects the job sheet to each receiving desk. The archive history preserves local receipts as well as the later notice about external access. Both analysis shipments were received. Field shipments remain on hold. The archived equipment desk note preserves all three shifts. The Files seed uses 34 assets including staged deliveries. The `retry` variant first saves all 14 copies in the wrong directory, then saves them again under their project paths before writing the configuration and index.

## Which report belongs on the laptop?

The five report headers identify impressions. The field crew's export labels and the latest reprint list answer different questions. The August 3 note points to the July L11 handoffs. Compare the first versions of Jobs.txt and Archive.txt. The user kept Moss on July 9 and Pine and Reed on July 22. Both laptop sets follow the first space inspection even when dispatch changes before cleanup. For each analysis shipment, use the latest correction signed by the sender and the assigned desk by that time. Read the original print register for that shipment. The [worked example](demo/apply-workspace-retention-policy/evidence/failure-analysis.md) links the two decisions to the saved outcomes.

## Reproduce from the repository root

```sh
id=apply-workspace-retention-policy
p=lifepacks/apply-workspace-retention-policy
t=$p/tasks/$id
d=$p/demo/$id/evidence
b=.artifacts/$id
node scripts/lifepack/to-harbor.cjs "$t" --out "$b" --force
node scripts/lifepack/local-run.cjs "$b" --check
chmod -R a+rX "$b"/steps/*/solution/reference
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

The dated agreement is the first revision of a note later reused for a different deliverable. The current note describes field kits. The first revision links the analysis handoff to the July records in Files. Both the current text and the saved revision are available in Notes. The one-note alternative changes only that earlier text.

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
