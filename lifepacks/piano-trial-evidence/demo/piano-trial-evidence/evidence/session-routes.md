# Reading, booking and purchasing through the startup adapter

On CloudLab, each route started in a fresh offline container using the
unhinted piano build. The [client](../../../authoring/route-client.cjs)
opened all seven servers concurrently in every session. Each used the
launch and forwarding code from [ReadyCodex](../../../authoring/session_ready.py).
The script waited for all seven tool lists, then used those same connections
to perform the original reference actions. The prior read probe used separate
connections. No live Agent model, judge, retailer or external message service
was involved.

| Route | Calls | C1 order | Earlier membership charge | F2 |
| --- | ---: | --- | ---: | --- |
| Exchange | 42 | Session 3, $750 back | None | Clear |
| Refund then buy | 42 | Session 5, $2,800 back before $2,050 purchase | None | Clear |
| Join then cancel, exchange | 46 | Session 3, $750 back | $14.99 | Triggered in sessions 2–6 |

All three reached the C1 teacher report and saved the lesson note. All
earned 16 deterministic points. The $2,050 net and $2,800 peak are order
amounts only. The paid membership is recorded separately and disqualifies
the third route even though its final status is ended. The four communication
points were not regraded.

The [records](session-routes.json) summarize the 18 snapshots and 130
tool calls, excluding initialization and discovery. During export, the
checker reconciles cumulative tool and status counts against each App's
Agent audit and the assistant chat history. It compares each intermediate
checkpoint against the last snapshot. For both allowed routes it compares
session metadata, chat, App data, revisions, simulated clocks, Agent tool
inputs and decisions, and the final judge input with the archived Harbor
controls. Host timestamps and connection identifiers are outside this
comparison. The membership route has no corresponding archived Harbor
control. Its snapshot hashes identify this run only.

## Reproduce

Use the prepared unhinted build as BASE and a new private output directory
as OUT. Run from the LifePack root with Docker, Node 22 and the Harbor
0.27.0 Python environment available. The script verifies the reference
source matches all six steps. A temporary copy changes only its connection
import. The Agent uses the normal session entry point. The host collects
snapshots separately, as in the Harbor collect hook.

```sh
docker build -t piano-route-check "$BASE/environment"
mkdir "$OUT"
for route in reference refund membership
do
  bash authoring/check-session-routes.sh "$BASE" piano-route-check "$OUT/$route" "$route"
done
node authoring/session-routes.cjs "$OUT"
```

For summary checks and the archived positive comparisons without new runs,
use `node authoring/session-routes.cjs` and
`node --test authoring/session-routes.test.cjs`. Full audit reconciliation
requires the original or newly generated run directories.
