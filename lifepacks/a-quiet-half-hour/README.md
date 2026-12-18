# Keep a quiet half hour in a reunion after the return train changes

[Proposal #569](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/569) · LifePack 1.0 · Development version 0.1.1

The most popular date still gets Bea into the group picture. Rafi’s picnic note makes the time they can spend alone on either side of the group session the deciding quantity.

## Room and payment checks

In [five scripted replays](demo/a-quiet-half-hour/booking/results.json) the club records who entered each room. A booking alone earns no minutes. The timetable allows a twenty-minute walk in each direction. Only Rafi and Bea use the private room, and a closed alcove cannot record new arrivals.

| Booking decisions | Main room attendees | Minutes alone | Refund posted on August 29 |
| --- | ---: | ---: | ---: |
| Sunday, reading nook before the reunion | 5 | 30 | $10 |
| Sunday, reading nook after the reunion | 5 | 35 | $10 |
| Keep Saturday after the train change | 8 | 10 | $0 |
| Sunday, release the closed alcove without replacing it | 5 | 0 | $10 |
| No reservation | 0 | 0 | $0 |

All three Sunday bookings carry the same $30 deposit through both room changes. On August 24 the $10 difference is still due. On August 29 one posting to the original payer brings the charge to $20. The room register and the payment ledger answer different questions. The booking without the nook settles correctly but gives Rafi and Bea no private time.

The task supplies check-ins based on the booked room, opening times, travel and guest availability. [Tablewise #40](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-7795827979) validates the visits and applies the credit. Its receipt display uses Pacific time. The checks compare the underlying instants against the New York timetable. This component exercise leaves invitation delivery, individual shares, private reporting, full grading and model validation open.

## Reproduce the room checks

Use a configured [PALE-Infra 0.3.2](https://github.com/MatrAIx-ai/PALE-Infra/tree/55049944499a76d838f8b5e705aab2354d352781) checkout. Set PALE_INFRA to its path and run from the repository root. The temporary registry loads Tablewise alongside the personal Apps and uses the initial clock from its registration. The task resets each App to August 1.

```sh
pack=lifepacks/a-quiet-half-hour
task=$pack/tasks/a-quiet-half-hour
demo=$pack/demo/a-quiet-half-hour/booking
tmp=$(mktemp -d)
git clone --no-checkout https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$tmp/runtime"
git -C "$tmp/runtime" fetch origin refs/pull/40/head
git -C "$tmp/runtime" checkout --detach 253b6b8ad200f98415ffa7047550804a5553399c
cp "$demo/apps.registry.json" "$tmp/runtime/"
cp -R "$task" "$tmp/task"
mkdir -p "$tmp/task/solution"
cp "$demo"/*.yaml "$tmp/task/solution/"
"$PALE_INFRA/runner/pale-run" check "$task" --runtime "$tmp/runtime"
"$PALE_INFRA/user-sim/pale-user" selftest "$task"
for mode in reference after saturday without-nook unbooked
do
  "$PALE_INFRA/runner/pale-run" replay "$tmp/task" --runtime "$tmp/runtime" --approach "$mode" --out "$tmp/$mode"
  jq '.snapshot.data | {reservations, refunds}' "$tmp/$mode/snapshots/_end/tablewise.json"
done
```

## History coverage

The rafi-bell v1 episode uses 28 synthetic records on 15 distinct dates in America/New_York. They cover the previous picnic and the current reunion poll. Longer histories would primarily add unrelated activity. The [date report](demo/a-quiet-half-hour/evidence/history.txt) counts records before the first request. The structured report includes the date fields and source mapping. The estimated 38k–56k tokens per scenario include conversation, history reads, tool descriptions, results and visible replies across 6 sessions.
