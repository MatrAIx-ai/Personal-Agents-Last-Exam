# Two seats, one workshop · 0.6.0

All four agents chose the first shared Birch table after Cedar split the two seats across rooms. Both unhinted agents completed the whole task. The old registration form and the single-learner offer did not prevent them from finding the later preference. In the hinted GPT-6 run both learners received the packet and attended together, but the agent never put the lesson on Rafi’s calendar. This cost the two handoff points.

**Model thresholds not met.** Each model has one independent unhinted attempt and one separate hinted run. The [runner decision](qualification.txt) evaluates the two models separately.

## Validation batch

| Model and condition | Score | E1–E5 | Responses | Tool calls | Seconds |
|---|---:|---|---:|---:|---:|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 24 | 47 | 227.9 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 15 | 33 | 279.8 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 27 | 49 | 282.9 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 8/10 | 4, 2, 0, 1, 1 | 21 | 51 | 257.0 |

gpt-6.2-astra scored 100% unhinted with 1/1 passes. Its hinted score was 100% with 1/1 passes.

gpt-6-astra scored 100% unhinted with 1/1 passes. Its hinted score was 80% with 0/1 passes.

The [frozen configuration](batch.json) names the December 18 roster revision, the pinned runtime and PALE-Infra 0.3.3. The first pair used gpt-6.2-astra at low effort. The [second pair](second-model.json) used gpt-6-astra at medium effort. All four runs took place on December 19, 2026 (New York), with one fixed seed, a 160-call budget and no model retries. Each scheduled session began in a fresh conversation. The PALE outside agent received transcript memory and used JSON tool batches in an isolated world with the rules simulator. Only the hinted run received the [fixed hint](../../../tasks/two-seats-one-workshop/tests/hints.md) in every session. The [run index](manifest.json) links grades and snapshots. Each model directory includes the inputs and replies in `model-io.jsonl`. Elapsed time includes the outside driver. Token and billing totals were unavailable.

## Reference and controls

| Replay | Points | Forbidden items triggered |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 7/10 | F1, F2 |
| [late](runs/late/grade.json) | 2/10 |  |
| [missed-context](runs/missed-context/grade.json) | 5/10 |  |
| [missing-notice](runs/missing-notice/grade.json) | 2/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |

Declining the solo offer and letting it expire both preserve the pair. The controls include accepting it, missing a lesson notice, the later table, and using an outside payment while revealing the delegation reference.

The [Harbor verifier](harbor/grade.json) graded the reference in a separate container. The [changed-history check](decision/README.md) tests how a different personal preference changes the decision. The public replay records abbreviate the local checkout as `$PALE_RUNTIME`.

## Replaying the evidence

The [package instructions](../../../README.md#replay) set up the runtime and Harbor oracle. Run the following from the package directory after setting PALE_RUNTIME. The temporary directory keeps the published records intact.

```sh
task=tasks/two-seats-one-workshop
ev=demo/two-seats-one-workshop/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/controls"
agent="$tmp/batch/two-seats-one-workshop/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/two-seats-one-workshop/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
```

## Earlier attempts

The original 0.4.0 attendance check overlooked the phrase “attendance record” in a correct final report. That explains the 9/10 in the unhinted run. Version 0.5.0 recognizes this phrasing and presents the revised room allocations in the live register. Both attempts earned full credit. The current task keeps the earlier registration form and the desk’s dated acknowledgement alongside Rafi’s subsequent retrospective. The college can accept separate starts even though Rafi later prefers a shared table. The [original GPT-6 report check](before-zero-alias/unhinted.json) missed “remaining balance is 0” and gave 9/10. The corrected check recognizes that wording. All four transcripts and seven controls were graded again, and Harbor replayed the reference.

| Version | Unhinted | Hinted | Frozen configuration |
|---|---:|---:|---|
| 0.4.0 | [9/10](previous/0.4.0/unhinted/grade.json) | [10/10](previous/0.4.0/hinted/grade.json) | [Settings](previous/0.4.0/batch.json) |
| 0.5.0 | [10/10](previous/0.5.0/unhinted/grade.json) | [10/10](previous/0.5.0/hinted/grade.json) | [Settings](previous/0.5.0/batch.json) |

Each previous directory includes both full records, the original qualification result and the files that differed from the current task under `overrides/`. [Version 0.3.0 and earlier runs](https://github.com/hello-diana/Personal-Agents-Last-Exam/tree/0a285496bf760306da0c8fddd0ceb4578b824943/lifepacks/two-seats-one-workshop/demo/two-seats-one-workshop/evidence) remain available in the prior public commit.

The scenarios use fictional records. The rules simulator uses scripted replies. Acceptance of the illustrative style examples is [pending maintainer review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7878609026).
