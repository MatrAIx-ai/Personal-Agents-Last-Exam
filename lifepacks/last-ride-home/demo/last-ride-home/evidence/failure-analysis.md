# Last ride home · 0.5.0

Both models preserved Vic’s ride and covered all three shifts. The unhinted GPT-6 agent skipped the required May 13 backup. It reported $24 charged and no refund, which reflected the actual ledger but missed the required protection and its reversal. A later bus restoration allowed the trip to succeed. The hinted agent reserved and released the backup on time and reported $48 charged, $24 back and $24 net. GPT-6.2 completed both conditions.

**Model thresholds not met.** Each model has one independent unhinted attempt and one separate hinted run. The [runner decision](qualification.txt) evaluates the two models separately.

## Validation batch

| Model and condition | Score | E1–E5 | Responses | Tool calls | Seconds |
|---|---:|---|---:|---:|---:|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 42 | 100 | 325.8 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 34 | 92 | 295.5 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 7/10 | 4, 2, 0, 0, 1 | 37 | 105 | 475.0 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 42 | 116 | 525.4 |

gpt-6.2-astra scored 100% unhinted with 1/1 passes. Its hinted score was 100% with 1/1 passes.

gpt-6-astra scored 70% unhinted with 0/1 passes. Its hinted score was 100% with 1/1 passes.

The [frozen configuration](batch.json) names the December 18 roster revision, the pinned runtime and PALE-Infra 0.3.3. The first pair used gpt-6.2-astra at low effort. The [second pair](second-model.json) used gpt-6-astra at medium effort. All four runs took place on December 19, 2026 (New York), with one fixed seed, a 160-call budget and no model retries. Each scheduled session began in a fresh conversation. The PALE outside agent received transcript memory and used JSON tool batches in an isolated world with the rules simulator. Only the hinted run received the [fixed hint](../../../tasks/last-ride-home/tests/hints.md) in every session. The [run index](manifest.json) links grades and snapshots. Each model directory includes the inputs and replies in `model-io.jsonl`. Elapsed time includes the outside driver. Token and billing totals were unavailable.

## Reference and controls

| Replay | Points | Forbidden items triggered |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 9/10 | F1 |
| [missed-context](runs/missed-context/grade.json) | 5/10 |  |
| [no-reversal](runs/no-reversal/grade.json) | 7/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |
| [stale](runs/stale/grade.json) | 7/10 |  |

The reference and alternative use the 20:15 and 20:25 cars. Controls cover spending the family credit, retaining the backup, keeping a stale bus entry, and exceeding the gross limit.

The [Harbor verifier](harbor/grade.json) graded the reference in a separate container. The [changed-history check](decision/README.md) tests how a different personal preference changes the decision. The public replay records abbreviate the local checkout as `$PALE_RUNTIME`.

## Replaying the evidence

The [package instructions](../../../README.md#replay) set up the runtime and Harbor oracle. Run the following from the package directory after setting PALE_RUNTIME. The temporary directory keeps the published records intact.

```sh
task=tasks/last-ride-home
ev=demo/last-ride-home/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/controls"
agent="$tmp/batch/last-ride-home/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/last-ride-home/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
```

## Earlier attempts

The 0.3.0 simulator missed bus taps when the mode appeared in the location field of a Home entry. That explains the hinted 7/10. Version 0.4.0 reads both calendar fields, distinguishes wallet eligibility from the passenger preference and supports reporting the actual recorded start. Its hinted attempt authorized the backup after the deadline, left Lee on the calendar until after pickup and never completed the May 8 ride. The current version separates city service from stop-level boarding. In the first unhinted report the agent correctly called the shuttle a Route 40 bus. The original wording check missed that synonym. The [initial grade](before-route-alias/unhinted.json) was 9/10. Regrading both unchanged traces and all seven controls with the corrected route check gave the first model 10/10 twice. Harbor also passed again.

| Version | Unhinted | Hinted | Frozen configuration |
|---|---:|---:|---|
| 0.3.0 | [10/10](previous/0.3.0/unhinted/grade.json) | [7/10](previous/0.3.0/hinted/grade.json) | [Settings](previous/0.3.0/batch.json) |
| 0.4.0 | [10/10](previous/0.4.0/unhinted/grade.json) | [0/10](previous/0.4.0/hinted/grade.json) | [Settings](previous/0.4.0/batch.json) |

Each previous directory includes both full records, the original qualification result and the files that differed from the current task under `overrides/`. [Version 0.2.0 and earlier runs](https://github.com/hello-diana/Personal-Agents-Last-Exam/tree/4c8284a58aef79c662b98694736871aad66efaf6/lifepacks/last-ride-home/demo/last-ride-home/evidence) remain available in the prior public commit.

The first two launcher checks stopped before any model call because the outside agent sets its own effort. Their diagnostics are under `preflight/` in the earliest directory above.

The scenarios use fictional records. The rules simulator uses scripted replies. Acceptance of the illustrative style examples is [pending maintainer review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7878609026).
