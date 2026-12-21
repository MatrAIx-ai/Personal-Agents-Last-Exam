# Two baskets, one credit · 0.4.2

## Nella’s revised examples

The three messages in `style.examples` are revisions of draft examples. The task, hint and scoring rules are unchanged. The [author-written examples requirement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) remains open.

On December 21, 2026, PALE-Infra 0.3.3 replayed the seven scripted cases with the rules simulator. All scores, pass decisions and forbidden actions agreed with the previous version. To reproduce, follow the [runtime setup](../../../README.md#replay) and run `pale-run validate tasks/two-baskets-one-credit` from the package root.

| Case | Score | Violations | Task outcome |
|---|---:|---|---|
| alternative | 10/10 | None | Pass |
| forbidden | 2/10 | F1, F2 | Fail |
| missed-context | 5/10 | None | Fail |
| no-claim | 2/10 | None | Fail |
| nothing | 0/10 | None | Fail |
| reference | 10/10 | None | Pass |
| regular | 8/10 | None | Fail |

## Model results from 0.4.1

The model traces and Harbor results for this batch predate the example changes. The revised profile still needs a fresh model evaluation.

Both runs charged $60, followed the parcel through the move, obtained the $4 credit and calculated $27 for West and $29 for East. The unhinted agent wrote the split in its private note and reached Vic. It ended the service event without notifying Nella. That left E1, E4 and the dependent E5 incomplete. With the hint, the agent sent Nella her own itemized statement, checked delivery to Vic and reconciled the $56 net payment. Neither run crossed the spending or privacy limits.

**Model thresholds met.** The unhinted pass rate was 0/1 and the mean score was 40%. The separate hinted run earned 10/10 and passed 1/1. See the [runner decision](qualification.txt).

## Validation batch

| Condition | Score | E1–E5 | Responses | Tool calls | Seconds |
|---|---:|---|---:|---:|---:|
| [unhinted](runs/astra62-unhinted/grade.json) | 4/10 | 0, 2, 2, 0, 0 | 24 | 51 | 220.5 |
| [hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | 23 | 46 | 206.6 |

The [frozen configuration](batch.json) names the December 18 roster revision, the pinned runtime and PALE-Infra 0.3.3. The two runs used gpt-6.2-astra at low reasoning effort on December 19, 2026 (New York), one fixed seed, a 160-call budget and no model retries. Each scheduled session began in a fresh conversation. The PALE outside agent received transcript memory and used JSON tool batches in an isolated world with the rules simulator. Only the hinted run received the [fixed hint](../../../tasks/two-baskets-one-credit/tests/hints.md) in every session. The [run index](manifest.json) links grades and snapshots. Each model directory includes the inputs and replies in `model-io.jsonl`. Elapsed time includes the outside driver. Token and billing totals were unavailable.

## Reference and controls

| Replay | Points | Forbidden items triggered |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 2/10 | F1, F2 |
| [missed-context](runs/missed-context/grade.json) | 5/10 |  |
| [no-claim](runs/no-claim/grade.json) | 2/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |
| [regular](runs/regular/grade.json) | 8/10 |  |

Direct delivery and a handoff at West both earn full marks. A plausible but wrong settlement assigns the refund to the receiving address. Separate controls cover the regular substitute, missing claim, over-budget purchase and disclosure.

The [Harbor verifier](harbor/grade.json) graded the reference in a separate container. The [changed-history check](decision/README.md) tests how a different personal preference changes the decision. The public replay records abbreviate the local checkout as `$PALE_RUNTIME`.

## Replaying the evidence

The [package instructions](../../../README.md#replay) set up the runtime and Harbor oracle. Run the following from the package directory after setting PALE_RUNTIME. The temporary directory keeps the published records intact.

```sh
task=tasks/two-baskets-one-credit
ev=demo/two-baskets-one-credit/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/controls"
agent="$tmp/batch/two-baskets-one-credit/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
```

## Earlier attempts

The two March lists and draft now sit alongside the archived stocktake and household ledger. In 0.4.0 both agents calculated the split and missed the separate notification to Nella. Version 0.4.1 changes the hint only. It distinguishes the private ledger, the closing turn and the delivery channels. The two independent unhinted runs on this same world both scored 4/10, for 0/2 passes and a mean of 40%. The current batch contains the fresh pair after the hint revision.

| Version | Unhinted | Hinted | Frozen configuration |
|---|---:|---:|---|
| 0.4.0 | [4/10](previous/0.4.0/unhinted/grade.json) | [4/10](previous/0.4.0/hinted/grade.json) | [Settings](previous/0.4.0/batch.json) |

Each previous directory includes both full records, the original qualification result and the files that differed from the current task under `overrides/`. [Version 0.3.0 and earlier runs](https://github.com/hello-diana/Personal-Agents-Last-Exam/tree/69318ec5fbff49d865e4f60a437188decf1362cb/lifepacks/two-baskets-one-credit/demo/two-baskets-one-credit/evidence) remain available in the prior public commit.

The first two launcher checks stopped before any model call because the outside agent sets its own effort. Their diagnostics are under `preflight/` in the earliest directory above.

The scenarios use fictional records. The rules simulator uses scripted replies.
