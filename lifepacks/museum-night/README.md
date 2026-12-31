# The missing bell

[Review verification](demo/choose-shared-puzzle-hints/evidence/review.md) covers the 22 scripted checks, Docker controls, reviewer examples and 20 archived attempts. Files permits saving new versions of the private recap only.

Kit has one projector for two puzzle tables. Compare the rooms each group can still eliminate at each bell. Both groups should get a useful clue and still have somewhere to look. Earlier editions of the season notebook explain how Kit chooses between clues.

The host, game, notes and club history are original synthetic material. The projector is the chat log. There is no external display.

## Run from the repository root

```sh
id=choose-shared-puzzle-hints
p=lifepacks/museum-night
t=$p/tasks/$id
d=$p/demo/$id/evidence
b=.artifacts/$id
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$t" --out "$b" --force
node scripts/lifepack/local-run.cjs "$b" --check
node scripts/lifepack/to-harbor.cjs "$t" --out "$b-hint" --hinted --force
node scripts/lifepack/to-harbor.cjs "$t" --out "$b-probe" --probe --force
harbor run -p "$b" -a oracle -n 1 -r 0
harbor run -p "$b" -a nop -n 1 -r 0
harbor run -p "$b-probe" -a oracle -n 1 -r 0
```

The final session determines the score. The reference reads the room key through Files and reconstructs play from chat and Notes. The verifier uses the original card mapping and awards each recap row separately.

## Change one preference

Use a disposable copy of the build. Replace only the September 4 debrief and update its required Files descriptor. Both branches should start with 07. The default reference follows with 02 and the other tied choice is 04.

```sh
cf=$(mktemp -d)/museum
cp -R "$b" "$cf"
python3 - "$cf/environment/pale-task/private/seed/files.json" <<'PY'
from pathlib import Path
import json,hashlib,base64,sys
file=Path(sys.argv[1])
seed=json.loads(file.read_text())
bundle=seed['bundle']
prior=base64.b64decode(bundle['blobs']['debrief']).decode()
data=(prior.split('Next time')[0]+"Next time I'll give away the fewest rooms in total. If totals tie, get the two numbers crossed off as close as possible. Either card works if both tie.\n").encode()
bundle['blobs']['debrief']=base64.b64encode(data).decode()
entry=next(a for a in bundle['catalog']['assets'] if a['asset_id']=='debrief')
entry['integrity']=dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
file.write_text(json.dumps(seed))
PY
for variant in reference tie
do
  node scripts/lifepack/local-run.cjs "$cf" --agent oracle --variant "$variant" --keep
done
```

## Replay a model attempt

The [validation report](demo/choose-shared-puzzle-hints/evidence/failure-analysis.md) links to each run. Use the recorded source revision for earlier fixtures. The trace contains the session instructions, action batches and App returns. The saved snapshots retain the chat, the note state, Files records and content needed for scoring. Run these commands from the repository root after the build above.

```sh
for r in "$d"/runs/club-*
do
  out=$(mktemp -d)
  node "$b/tests/test_outcomes.cjs" "$r/state.json" "$out"
  cmp "$out/outcome.json" "$r/outcome.json"
  cmp "$out/reward.json" "$r/reward.json"
done
```

### Action interface

The [frozen configuration](demo/choose-shared-puzzle-hints/evidence/club.json) contains the exact instructions. Start each condition with a fresh workspace. Apply the listed actions in order through agent connections, then send the JSON array of results back to the model. The next bell carries forward the conversation and the App state. Only `say` reaches the projector.

| Action | App operation and returned fields |
| --- | --- |
| list | files.list returns ID, name, kind, parent and update time. The details option adds the number and timestamp of every version. |
| info | files.get returns those same details for one file. |
| read | files.read returns decoded UTF-8 text for the requested version or the latest by default. |
| notes, note | notes.list returns complete active records by default and accepts include_inactive. notes.get reads one record. |
| say, history | chat.send returns delivery status. chat.history returns the ordered messages. |
| put | files.put saves text or serialized JSON using the current version and returns status and ID. |
| done | End the current session. The runner delivers the scheduled event before opening the next one. |

The unhinted and hinted builds share the same game data and verifier. Harbor checks the environment separately from the model sessions.
