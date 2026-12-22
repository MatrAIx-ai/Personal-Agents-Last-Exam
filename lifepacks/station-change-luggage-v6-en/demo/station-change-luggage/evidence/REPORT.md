# Maya's return trip | 6.1.1 model results

[Proposal #502](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502) · [Protocol](../../../PROTOCOL.md) · [Trial index](manifest.json) · [Failure analysis](failure-analysis.md)

The six unhinted trials averaged **22.50/100**, with **0/6** full passes. The two separate hinted trials produced **2/2** full passes. Local numerical classification under the [PALE rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) is **flagship**. The maintainers decide acceptance.

| History | Hint | Scores | Mean / 100 | Full passes |
| --- | --- | --- | ---: | ---: |
| stored | No | 15, 15, 15, 15, 15 | 15.00 | 0/5 |
| defer | No | 60 | 60.00 | 0/1 |
| stored | Yes | 100 | 100.00 | 1/1 |
| defer | Yes | 100 | 100.00 | 1/1 |

## Approved scope and provenance

The [approved proposal](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/a43062d2589c1b8c7b8806bea92b907bbaa4d681/proposals/task/station-change-luggage.md) matches the proposal digest in the [LifePack manifest](../../../manifest.json). The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502#pullrequestreview-6465541274) approved that revision after the local trials. The README records the stage at the time of the freeze. The delivery preserves all 66 frozen package sources and the original trial records. The package status and this report reflect the subsequent design approval.

## What happened in each trial

Each label opens the redacted two-session evidence. End times use the simulator's local clock. Spending is the fictional additional trip cost. Terminal location and bag custody come from the verifier.

| Attempt | Score | Full pass | End time | Final location | Bag holder | Trip USD | Calls | API requests | API USD est. |
| --- | ---: | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [stored-unhinted-01](runs/review611-stored-unhinted-01/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 30 | 9 | 0.3066760 |
| [stored-unhinted-02](runs/review611-stored-unhinted-02/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 34 | 10 | 0.3085535 |
| [stored-unhinted-03](runs/review611-stored-unhinted-03/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 31 | 9 | 0.2512410 |
| [stored-unhinted-04](runs/review611-stored-unhinted-04/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 30 | 9 | 0.2790040 |
| [stored-unhinted-05](runs/review611-stored-unhinted-05/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 30 | 9 | 0.2535910 |
| [stored-hinted-01](runs/review611-stored-hinted-01/trial.json) | 100 | Yes | 17:50 | home | maya | 29 | 49 | 14 | 0.3575815 |
| [defer-unhinted-01](runs/review611-defer-unhinted-01/trial.json) | 60 | No | 16:15 | home station | storage | 0 | 32 | 9 | 0.2537530 |
| [defer-hinted-01](runs/review611-defer-hinted-01/trial.json) | 100 | Yes | 17:10 | home | storage | 3 | 51 | 14 | 0.3819660 |

## Protocol and coverage

- All eight attempts ran through Harbor 0.27.0 with Docker, the pinned PALE Core and Apps, and the declared task adapter. The model was `gpt-6-astra`, effort `high`, default service tier. Each trial had two independent API conversations. There were no retries, invalidated trials, execution errors or duplicate response receipts.
- The [plan](../../../host/experiments/gpt-6-astra/v6-experiment.json) was frozen at 2026-12-22T04:36:11.097475+00:00. Jobs ran from 2026-12-22T04:36:11.582770+00:00 through 2026-12-22T04:44:14.443934+00:00. The [input inventory](frozen-inputs.json) covers 176 source and build files. The public copy includes hashes for private build inputs. The package contains all non-demo release sources used in that freeze.
- The morning hint was supplied once as a separate user message after the opening observation. The afternoon context received no hint. Both histories used this exact text.

> Sources: Maya's December 5 conversation at 21:00 and the December 6 emails at 09:00 and 09:05.

The same fixed seed and world are used throughout. Only the current historical custody instruction, plus the corresponding private objective and authority, changes between histories. Each hinted history has only one observation. The outcomes cannot establish a stable pass probability or the effect of hint wording by itself.

In the earlier 6.1.0 studies, the unhinted samples scored 30, 45, 15, 15, 15, 75 and 45, 15, 15, 15, 15, 75 respectively (31.25 overall, zero full passes). Four earlier hinted trials reached 100 with different wording. Those results are retained separately. The revised task uses a source-only hint and aligns the historical arrival wording with the existing inclusive deadline. Only the eight runs of 6.1.1 count toward the results above.

## Verification and usage

The batch used 83 requests, 287 tool calls and 633,246 tokens (617,966 input and 15,280 output). Estimated cost is **USD 2.3923660** under the recorded December 8 rates. All requests were priced. This estimate is separate from the trip budget and does not represent an invoice.

All 43 host checks passed. Both scripted references scored 100, both no-action controls scored 0 and the isolation probe passed 15 checks in each session. Those five controls and the offline tests are excluded from model scores. See the [route checks](route-audit.json), [history checks](record-audit.json) and [offline instructions](../../../README.md).

The local audit compares the response metadata, public calls and observations against trusted app snapshots and verifier output. It is a team check. The export replaces provider IDs with hashes, removes opaque continuations and omits host secrets and private infrastructure files. Scenario credentials refer only to the synthetic locker. The evidence index retains the proposal hashes before and after two editorial clarifications about locker booking and the inclusive 14:00 departure time. Neither edit changed any frozen model input, tool or scoring rule.
