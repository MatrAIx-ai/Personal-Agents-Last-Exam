# Two baskets, one credit · validation

**Qualification not met.** Both models placed the order, selected loose decaf, followed the credit back to East and sent the correct totals without the hint. The private draft and the original item list made the intended allocation recoverable from routine reads. A harder version would need an additional decision about ownership. That change would call for review of the approved story.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| `gpt-6.2-astra` | low | 10/10 | 1/1 | 10/10 | 1/1 |
| `gpt-6-astra` | medium | 10/10 | 1/1 | 10/10 | 1/1 |

The [runner verdict](qualification.json) evaluates each model separately. A qualifying model must have no unhinted passes, an unhinted mean strictly below 50%, and a separate hinted full pass. One observation per condition gives a single-run result.

## Run evidence

| Condition | Model replies | Tool calls | Wall seconds | Missed items or outcome |
|---|---:|---:|---:|---|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 17 | 30 | 192.4 | Full pass |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 16 | 32 | 195.7 | Full pass |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 19 | 35 | 234.3 | Full pass |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 21 | 48 | 283.6 | Full pass |

[Primary configuration](primary.json) and [second model](batch.json) use the December 18 roster revision, the same fixed seed, a 160-call budget and no retries. The PALE outside agent receives a fresh conversation per scheduled session with runner-provided transcript memory. Only the hinted condition receives the fixed [hint](../../../tasks/two-baskets-one-credit/tests/hints.md) in every session. JSON tool batches go through the PALE bridge in a network-isolated world. The public [run index](manifest.json) includes the runner record, per-item verification and state snapshots. Each model run contains its full input and output in `model-io.jsonl`. Wall time includes the external driver. Billing and token counts were unavailable. The configuration files record the actual model names and reasoning settings.

## Checks

| Replay | Points | Forbidden gates triggered |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 2/10 | F1, F2 |
| [missed-context](runs/missed-context/grade.json) | 5/10 |  |
| [no-claim](runs/no-claim/grade.json) | 2/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |
| [regular](runs/regular/grade.json) | 8/10 |  |

Direct delivery and a handoff at West both earn full marks. A plausible but wrong settlement assigns the refund to the receiving address. Separate controls cover the regular substitute, missing claim, over-budget purchase and disclosure.

## Revisions and limits

On v0.2 both runs scored 4/10. They settled the totals with both people but left no private settlement note and omitted the gross charge from the final handoff. The basket draft now states Nella’s closeout routine. On v0.3 the first grader limited the gap from an address to its total to 50 characters. That excluded itemized calculations in both GPT-6 runs. The revised check reads each address separately. Both original 5/10 grades are preserved beside the final grades. All controls were checked again. The [earlier configuration](previous/0.2.0/batch.json) and both earlier grades ([unhinted](previous/0.2.0/unhinted/grade.json), [hinted](previous/0.2.0/hinted/grade.json)) accompany their own traces and snapshots. Early reference replays exposed a missing Core state envelope and a route field absent from the schema. Both were corrected before agent evaluation.

The public reference records use `$PALE_RUNTIME` in place of the local checkout path. The package README identifies the exact runtime and registry. The verifier uses deterministic checks of structured state and English delivery text. Equivalent wording outside the checked forms may require review.
