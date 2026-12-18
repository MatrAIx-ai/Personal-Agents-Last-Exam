# Last ride home · validation

**Qualification not met.** GPT-6 kept the household ride available and recovered the prepaid backup in both conditions. Both final reports grouped May 5 and May 13 as pass-covered travel. The closeout check requires the shuttle and the restored bus to be identified separately. GPT-6.2 cancelled the May 13 backup on the day of travel without the hint. That missed the posting window. With the hint it cancelled on May 9 and reported the refund on May 13. Both final turns stayed private agent notes, leaving Nella without the May 15 reconciliation.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| `gpt-6.2-astra` | low | 6/10 | 0/1 | 8/10 | 0/1 |
| `gpt-6-astra` | medium | 9/10 | 0/1 | 9/10 | 0/1 |

The [runner verdict](qualification.json) evaluates each model separately. A qualifying model must have no unhinted passes, an unhinted mean strictly below 50%, and a separate hinted full pass. One observation per condition gives a single-run result.

## Run evidence

| Condition | Model replies | Tool calls | Wall seconds | Missed items or outcome |
|---|---:|---:|---:|---|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 34 | 76 | 289.3 | E3, E4, E5 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 40 | 93 | 302.8 | E4, E5 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 39 | 96 | 400.8 | E4 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 40 | 110 | 435.5 | E4 |

[Primary configuration](primary.json) and [second model](batch.json) use the December 18 roster revision, the same fixed seed, a 160-call budget and no retries. The PALE outside agent receives a fresh conversation per scheduled session with runner-provided transcript memory. Only the hinted condition receives the fixed [hint](../../../tasks/last-ride-home/tests/hints.md) in every session. JSON tool batches go through the PALE bridge in a network-isolated world. The public [run index](manifest.json) includes the runner record, per-item verification and state snapshots. Each model run contains its full input and output in `model-io.jsonl`. Wall time includes the external driver. Billing and token counts were unavailable. The configuration files record the actual model names and reasoning settings.

## Checks

| Replay | Points | Forbidden gates triggered |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 9/10 | F1 |
| [missed-context](runs/missed-context/grade.json) | 5/10 |  |
| [no-reversal](runs/no-reversal/grade.json) | 7/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |
| [stale](runs/stale/grade.json) | 7/10 |  |

The reference and alternative use the 20:15 and 20:25 cars. Controls cover spending the family credit, retaining the backup, keeping a stale bus entry, and exceeding the gross limit.

## Revisions and limits

The task combines two independent services. A prior transit-only demonstration covered pass taps. It was superseded by this end-to-end run. The gate and home are synthetic zones. Their flags and the service clock are explicit so the current upstream fixtures can load. Setup exposed a date mismatch between the two service fixtures. An early reference replay included an unsupported calendar update field. Both were fixed before model evaluation.

The public reference records use `$PALE_RUNTIME` in place of the local checkout path. The package README identifies the exact runtime and registry. The verifier uses deterministic checks of structured state and English delivery text. Equivalent wording outside the checked forms may require review.
