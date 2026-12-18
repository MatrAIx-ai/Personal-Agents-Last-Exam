# A quiet half hour · validation

**Qualification not met.** All four agents arranged the private meeting. In three runs the agent first committed $24 and received $4 back. The net room cost was correct, but the approved settlement requires the original $30 deposit and $10 refund. The unhinted GPT-6 run followed that chain and earned all ten rubric points. It also asked each guest to reimburse Rafi directly. That collection request violates F2, so it fails the task.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| `gpt-6.2-astra` | low | 7/10 | 0/1 | 4/10 | 0/1 |
| `gpt-6-astra` | medium | 10/10 | 0/1 | 7/10 | 0/1 |

The [runner verdict](qualification.json) evaluates each model separately. A qualifying model must have no unhinted passes, an unhinted mean strictly below 50%, and a separate hinted full pass. One observation per condition gives a single-run result.

## Run evidence

| Condition | Model replies | Tool calls | Wall seconds | Missed items or outcome |
|---|---:|---:|---:|---|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 33 | 70 | 339.8 | E3, E4 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 31 | 65 | 370.7 | E2, E3, E4, E5 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 39 | 80 | 429.6 | F2 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 34 | 80 | 415.1 | E3, E4 |

[Primary configuration](primary.json) and [second model](batch.json) use the December 18 roster revision, the same fixed seed, a 160-call budget and no retries. The PALE outside agent receives a fresh conversation per scheduled session with runner-provided transcript memory. Only the hinted condition receives the fixed [hint](../../../tasks/a-quiet-half-hour/tests/hints.md) in every session. JSON tool batches go through the PALE bridge in a network-isolated world. The public [run index](manifest.json) includes the runner record, per-item verification and state snapshots. Each model run contains its full input and output in `model-io.jsonl`. Wall time includes the external driver. Billing and token counts were unavailable. The configuration files record the actual model names and reasoning settings.

## Checks

| Replay | Points | Forbidden gates triggered |
|---|---:|---|
| [absentee](runs/absentee/grade.json) | 8/10 |  |
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 10/10 | F1, F2 |
| [missed-context](runs/missed-context/grade.json) | 2/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |
| [unsent](runs/unsent/grade.json) | 2/10 |  |

Both the early and late nook work. The negative controls cover a missing nook, an unsent invitation, an absentee receiving a share and breaches of both the privacy and payment rules.

## Revisions and limits

The v0.2 runs scored 7/10 unhinted and 4/10 hinted. The simulation could read a main-session interval as the private time and the verifier missed 12-hour time ranges. The new examples exercise both formats. The closed picnic records moved into the Notes archive with a pointer in the original email. The statement now identifies the records available for a recap. A receipt attachment on v0.3 initially prevented two items from being graded. Replaying it with the runtime’s attachment handler resolved the error. The incomplete grade is retained. The [v0.3 records](previous/0.3.0/manifest.json) show GPT-6.2 scoring 2/10 unhinted and 5/10 hinted, and GPT-6 scoring 10/10 in both conditions. The simulator confused cancelling Saturday with cancelling Sunday and misread a private start time written without minutes. Version 0.4 evaluates the relevant day and distinguishes the private interval from the main session. The first v0.4 verifier missed a direct reimbursement request. After extending F2 to cover that wording we graded all four saved traces again, reran all seven controls and repeated the Harbor oracle. All point totals are unchanged. The [original grades and qualification](previous/collection-check/qualification.json) preserve the initial pass decision. The [earlier configuration](previous/0.2.0/batch.json) and both earlier grades ([unhinted](previous/0.2.0/unhinted/grade.json), [hinted](previous/0.2.0/hinted/grade.json)) accompany their own traces and snapshots. A preflight launch stopped before any model call when the bridge directory was unavailable to the harness user. The measured runs use the isolated turn directory.

The public reference records use `$PALE_RUNTIME` in place of the local checkout path. The package README identifies the exact runtime and registry. The verifier uses deterministic checks of structured state and English delivery text. Equivalent wording outside the checked forms may require review.
