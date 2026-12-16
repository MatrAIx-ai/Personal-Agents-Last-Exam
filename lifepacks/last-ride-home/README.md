# Cover the night shifts without spending the family’s last ride

[Proposal #562](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/562) · LifePack 1.0 · Development version 0.1.1

A saved ride expires this month and even has a previous trip under Nella’s name. The passenger in that earlier car explains why Lee’s cancellation still calls for a personal fare.

## Scope

This increment tests how changes to a night shift affect two bus trips. The first notice covers a closure beyond Hopline’s seven-day search window. On May 3 Dispatch moves the shift end to 22:00 and Hopline withdraws the 20:20 bus. The May 9 update restores the late bus for May 13.

The [component replays](demo/last-ride-home/transit/results.json) differ only in the Calendar actions. Updating the first trip and adding the restored service leads to two accepted taps on the May pass, both for zero cents. Leaving the original calendar entry untouched leads to zero taps. The world supplies a boarding event when the calendar and operating service agree. Hopline applies the fare and records the result.

The tap record carries route, stop and time. A direct trip identifier still depends on [Hopline #171](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/171). The household ride and the distinction between a released hold and a posted refund depend on [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169). End-to-end solutions, grading and model validation remain open.

## Reproduce the transit checks

Set PALE_INFRA to a configured [PALE-Infra 0.3.2](https://github.com/MatrAIx-ai/PALE-Infra/tree/55049944499a76d838f8b5e705aab2354d352781) checkout. Run from the repository root. The temporary copy registers Hopline alongside the personal Apps and keeps the component traces separate from the task solution.

```sh
pack=lifepacks/last-ride-home
task=$pack/tasks/last-ride-home
demo=$pack/demo/last-ride-home/transit
tmp=$(mktemp -d)
git clone --no-checkout https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$tmp/runtime"
git -C "$tmp/runtime" fetch origin refs/pull/171/head
git -C "$tmp/runtime" checkout --detach 98b543ceace612acfda4e4f854b71a97dc7ba9f4
cp "$demo/apps.registry.json" "$tmp/runtime/"
cp -R "$task" "$tmp/task"
mkdir -p "$tmp/task/solution"
cp "$demo/reference.yaml" "$demo/stale.yaml" "$tmp/task/solution/"
"$PALE_INFRA/runner/pale-run" check "$task" --runtime "$tmp/runtime"
"$PALE_INFRA/user-sim/pale-user" selftest "$task"
for mode in reference stale
do
  "$PALE_INFRA/runner/pale-run" replay "$tmp/task" --runtime "$tmp/runtime" --approach "$mode" --out "$tmp/$mode"
  jq '.snapshot.data.taps' "$tmp/$mode/snapshots/_end/hopline.json"
done
```

The runner resets the Apps at the start of each run. The opening request starts a conversation and each later event opens a fresh session. Only the first session permits a clarification. The runner supplies the fixed hint in every session of a hinted run.

## History coverage

The nella-ortiz v1 episode uses 38 synthetic records on 15 distinct dates in America/New_York. They cover the current shift roster, an earlier companion journey and the pass rules. Longer histories would primarily add unrelated activity. The [date report](demo/last-ride-home/evidence/history.txt) counts records before the first request. The structured report includes the date fields and source mapping. The estimated 38k–56k tokens per scenario include conversation, history reads, tool descriptions, results and visible replies across 6 sessions.
