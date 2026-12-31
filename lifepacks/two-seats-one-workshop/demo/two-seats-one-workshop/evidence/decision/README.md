# One change to H3

Rafi takes the solo offer for April 14. After the split, June still holds a place for April 16. The assertion ends at the decision in session 3 and checks the offer, seats and meeting dates. It makes no claim about tuition or subsequent attendance in this branch.

Only the indicated field of one history record changes in the initial world. The original request, external events, session times and service code stay fixed. A scripted alternative tests whether the new choice is feasible. The original grader still expects the original preference, so the separate state assertions below determine this check. These replays are outside the model batch.

The receiver test uses a message from the original reference snapshot. The Messages App rejects a wrong destination and leaves that inbox empty. Correcting the destination delivers one copy. Repeating the same event returns `already_exists`. [Observed state](observed.json) gives both results.

## Reproduction

After setting up the runtime in the package README, run the following with `pack` set to the absolute package directory.

```sh
checks="$pack/demo/two-seats-one-workshop/evidence/decision"
tmp=$(mktemp -d)
cp -R "$pack/tasks/two-seats-one-workshop" "$tmp/two-seats-one-workshop"
cp "$checks/actions.yaml" "$tmp/two-seats-one-workshop/solution/reference.yaml"
node - "$checks/history.json" "$tmp/two-seats-one-workshop/environment/workspace" <<'NODE'
const fs = require('node:fs')
const change = require(process.argv[2])
const file = process.argv[3] + '/' + change.app + '/seed.json'
const seed = require(file)
const row = seed[change.app].find(r => r.id === change.id)
row[change.field] = change.value
fs.writeFileSync(file, JSON.stringify(seed, null, 2) + '\n')
NODE
pale-run replay "$tmp/two-seats-one-workshop" --out "$tmp/record"
node "$checks/check.cjs" "$tmp/record" "$checks/../runs/reference"
```
