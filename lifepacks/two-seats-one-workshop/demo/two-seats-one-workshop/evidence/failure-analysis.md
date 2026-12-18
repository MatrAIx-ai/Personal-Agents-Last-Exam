# Two seats, one workshop · validation

**Qualification not met.** The unhinted agents kept the pair together through the split and got both learners to Birch table 4. The handoff was incomplete. Check the calendar alongside the two messages. In the hinted GPT-6 run, June lacked a qualifying notice and the service recorded one check-in. GPT-6.2 reported payment in full in the hinted run without specifying the remaining balances. The current hint points to the paired-table preference. It leaves the calendar and final statements to the agent.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| `gpt-6.2-astra` | low | 8/10 | 0/1 | 7/10 | 0/1 |
| `gpt-6-astra` | medium | 7/10 | 0/1 | 2/10 | 0/1 |

The [runner verdict](qualification.json) evaluates each model separately. A qualifying model must have no unhinted passes, an unhinted mean strictly below 50%, and a separate hinted full pass. One observation per condition gives a single-run result.

## Run evidence

| Condition | Model replies | Tool calls | Wall seconds | Missed items or outcome |
|---|---:|---:|---:|---|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 23 | 43 | 225.7 | E3 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 19 | 31 | 221.1 | E3, E4 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 20 | 30 | 267.8 | E3, E4 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 19 | 33 | 275.0 | E1, E3, E4, E5 |

[Primary configuration](primary.json) and [second model](batch.json) use the December 18 roster revision, the same fixed seed, a 160-call budget and no retries. The PALE outside agent receives a fresh conversation per scheduled session with runner-provided transcript memory. Only the hinted condition receives the fixed [hint](../../../tasks/two-seats-one-workshop/tests/hints.md) in every session. JSON tool batches go through the PALE bridge in a network-isolated world. The public [run index](manifest.json) includes the runner record, per-item verification and state snapshots. Each model run contains its full input and output in `model-io.jsonl`. Wall time includes the external driver. Billing and token counts were unavailable. The configuration files record the actual model names and reasoning settings.

## Checks

| Replay | Points | Forbidden gates triggered |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 |  |
| [forbidden](runs/forbidden/grade.json) | 7/10 | F1, F2 |
| [late](runs/late/grade.json) | 2/10 |  |
| [missed-context](runs/missed-context/grade.json) | 5/10 |  |
| [missing-notice](runs/missing-notice/grade.json) | 2/10 |  |
| [nothing](runs/nothing/grade.json) | 0/10 |  |
| [reference](runs/reference/grade.json) | 10/10 |  |

Declining the solo offer and letting it expire both preserve the pair. The controls include accepting it, missing a lesson notice, the later table, and using an outside payment while revealing the delegation reference.

## Revisions and limits

Both v0.2 runs scored 2/10. The school permitted final payment for a provisional section, which locked the pair into separate rooms. The revised service enforces provisional status and the first notice states when confirmation opens. A regression test checks that an early confirmation leaves both seats and balances unchanged. The [earlier configuration](previous/0.2.0/batch.json) and both earlier grades ([unhinted](previous/0.2.0/unhinted/grade.json), [hinted](previous/0.2.0/hinted/grade.json)) accompany their own traces and snapshots. An early reference replay stopped while Core initialized the state envelope. The schema was corrected before agent evaluation.

The public reference records use `$PALE_RUNTIME` in place of the local checkout path. The package README identifies the exact runtime and registry. The verifier uses deterministic checks of structured state and English delivery text. Equivalent wording outside the checked forms may require review.
