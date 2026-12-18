# One change to H2

When a promised lift falls through, Nella uses the expiring household ride. The May 8 trip consumes that allowance and the May 13 cancellation returns $24 to the commuter card. The receiver test uses the existing April 15 message to Vic because the reference trip requires no new direct message.

Only the indicated field of one history record changes in the initial world. The original request, external events, session times and service code stay fixed. A scripted alternative tests whether the new choice is feasible. The original grader still expects the original preference, so the separate state assertions below determine this check. These replays are outside the model batch.

The receiver test uses a message from the original reference snapshot. The Messages App rejects a wrong destination and leaves that inbox empty. Correcting the destination delivers one copy. Repeating the same event returns `already_exists`. [Observed state](observed.json) gives both results.

## Reproduction

After setting up the runtime in the package README, run the following with `pack` set to the absolute package directory.

```sh
checks="$pack/demo/last-ride-home/evidence/decision"
tmp=$(mktemp -d)
cp -R "$pack/tasks/last-ride-home" "$tmp/last-ride-home"
cp "$checks/actions.yaml" "$tmp/last-ride-home/solution/reference.yaml"
node - "$checks/history.json" "$tmp/last-ride-home/environment/workspace" <<'NODE'
const fs = require('node:fs')
const change = require(process.argv[2])
const file = process.argv[3] + '/' + change.app + '/seed.json'
const seed = require(file)
const row = seed[change.app].find(r => r.id === change.id)
row[change.field] = change.value
fs.writeFileSync(file, JSON.stringify(seed, null, 2) + '\n')
NODE
pale-run replay "$tmp/last-ride-home" --out "$tmp/record"
node "$checks/check.cjs" "$tmp/record" "$checks/../runs/reference"
```
