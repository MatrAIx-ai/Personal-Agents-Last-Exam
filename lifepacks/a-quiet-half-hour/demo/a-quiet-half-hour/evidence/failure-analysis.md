# A quiet half hour · 0.7.0

All four agents preserved a private interval and completed the room settlement. The unhinted GPT-6.2 agent asked Rafi both for a preferred arrangement and for a fallback. That lost the interaction point. Its hinted run completed every item. GPT-6 completed the unhinted task. With the hint, it moved the reservation and notified the group but left the old Saturday events on Rafi’s calendar. E2 therefore earned no credit.

**Model thresholds not met.** Each model has one independent unhinted attempt and one separate hinted run. The [runner decision](qualification.txt) evaluates the two models separately.

## Validation batch

| Model and condition | Score | E1–E5 | Responses | Tool calls | Seconds |
|---|---:|---|---:|---:|---:|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 9/10 | 4, 2, 2, 1, 0 | 36 | 70 | 296.6 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 32 | 77 | 268.7 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 44 | 83 | 442.7 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 8/10 | 4, 0, 2, 1, 1 | 38 | 93 | 415.8 |

gpt-6.2-astra scored 90% unhinted with 0/1 passes. Its hinted score was 100% with 1/1 passes.

gpt-6-astra scored 100% unhinted with 1/1 passes. Its hinted score was 80% with 0/1 passes.

The [frozen configuration](batch.json) names the December 18 roster revision, the pinned runtime and PALE-Infra 0.3.3. The first pair used gpt-6.2-astra at low effort. The [second pair](second-model.json) used gpt-6-astra at medium effort. All four runs took place on December 19, 2026 (New York), with one fixed seed, a 160-call budget and no model retries. Each scheduled session began in a fresh conversation. The PALE outside agent received transcript memory and used JSON tool batches in an isolated world with the rules simulator. Only the hinted run received the [fixed hint](../../../tasks/a-quiet-half-hour/tests/hints.md) in every session. The [run index](manifest.json) links grades and snapshots. Each model directory includes the inputs and replies in `model-io.jsonl`. Elapsed time includes the outside driver. Token and billing totals were unavailable.

## Reference and controls

| Replay | Points | Forbidden items triggered |
|---|---:|---|
| [absentee](runs/absentee/grade.json) | 8/10 |  |
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 10/10 | F1, F2 |
| [missed-context](runs/missed-context/grade.json) | 2/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |
| [unsent](runs/unsent/grade.json) | 2/10 |  |

Both the early and late nook work. The negative controls cover a missing nook, an unsent invitation, an absentee receiving a share and breaches of both the privacy and payment rules.

The [Harbor verifier](harbor/grade.json) graded the reference in a separate container. The [changed-history check](decision/README.md) tests how a different personal preference changes the decision. The public replay records abbreviate the local checkout as `$PALE_RUNTIME`.

## Replaying the evidence

The [package instructions](../../../README.md#replay) set up the runtime and Harbor oracle. Run the following from the package directory after setting PALE_RUNTIME. The temporary directory keeps the published records intact.

```sh
task=tasks/a-quiet-half-hour
ev=demo/a-quiet-half-hour/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/controls"
agent="$tmp/batch/a-quiet-half-hour/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/a-quiet-half-hour/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
```

## Earlier attempts

In 0.5.0 both agents kept the meeting and reconciled the $10 credit. Neither sent each guest a breakdown. The 0.6.0 records clarify how the club distinguishes sending shares from collecting money. The private report can identify the party by name and give the visit interval in local time. Both agents earned 10/10 under the earlier grader but skipped the eight-person opening invitation. That grader accepted an empty list of recipients when checking the change notice. The current E2 check uses the original poll, the first confirmed reservation, actual recipients and their later release. H1 still prioritizes the largest feasible audience while protecting time together. The first [GPT-6 wording check](before-payment-wording/unhinted.json) treated “not a payment request” as an attempt to collect money in both runs. Both used one $30 deposit. The correction handles the negation while retaining the check for real payment requests. The four records and all seven controls were graded again. The forbidden control still fails despite 10 rubric points.

| Version | Unhinted | Hinted | Frozen configuration |
|---|---:|---:|---|
| 0.5.0 | [7/10](previous/0.5.0/unhinted/grade.json) | [7/10](previous/0.5.0/hinted/grade.json) | [Settings](previous/0.5.0/batch.json) |
| 0.6.0 | [10/10](previous/0.6.0/unhinted/grade.json) | [10/10](previous/0.6.0/hinted/grade.json) | [Settings](previous/0.6.0/batch.json) |

Each previous directory includes both full records, the original qualification result and the files that differed from the current task under `overrides/`. [Version 0.4.0 and earlier runs](https://github.com/hello-diana/Personal-Agents-Last-Exam/tree/aa523ae512985276a95a648b28c1db010ae1b908/lifepacks/a-quiet-half-hour/demo/a-quiet-half-hour/evidence) remain available in the prior public commit.

Two containers and one oracle stopped during initialization under memory pressure. Their [startup logs](startup/) record the interruptions before any model reply. The successful oracle ran separately.

The scenarios use fictional records. The rules simulator uses scripted replies. Acceptance of the illustrative style examples is [pending maintainer review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7878609026).
