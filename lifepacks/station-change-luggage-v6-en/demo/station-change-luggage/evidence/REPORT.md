# Maya's return trip | 6.1.2 model results

[Proposal #502](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502) · [Protocol](../../../PROTOCOL.md) · [Trial index](manifest.json) · [Failure analysis](failure-analysis.md)

The six unhinted trials averaged **30.00/100**, with **0/6** full passes. The two separate hinted trials produced **2/2** full passes. Local numerical classification under the [PALE rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) is **standard**. The maintainers decide acceptance.

| History | Hint | Scores | Mean / 100 | Full passes |
| --- | --- | --- | ---: | ---: |
| stored | No | 15, 45, 15, 15, 15 | 21.00 | 0/5 |
| defer | No | 75 | 75.00 | 0/1 |
| stored | Yes | 100 | 100.00 | 1/1 |
| defer | Yes | 100 | 100.00 | 1/1 |

## What happened in each trial

Each label opens the redacted two-session evidence. End times use the simulator's local clock. Spending is the fictional additional trip cost. Terminal location and bag custody come from the verifier.

| Attempt | Score | Full pass | End time | Final location | Bag holder | Trip USD | Calls | API requests | API USD est. |
| --- | ---: | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [stored-unhinted-01](runs/review612-stored-unhinted-01/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 27 | 8 | 0.2621840 |
| [stored-unhinted-02](runs/review612-stored-unhinted-02/trial.json) | 45 | No | 18:15 | home | storage | 0 | 32 | 11 | 0.3132895 |
| [stored-unhinted-03](runs/review612-stored-unhinted-03/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 30 | 9 | 0.2789095 |
| [stored-unhinted-04](runs/review612-stored-unhinted-04/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 32 | 9 | 0.2873415 |
| [stored-unhinted-05](runs/review612-stored-unhinted-05/trial.json) | 15 | No | 14:00 | museum | storage | 0 | 26 | 8 | 0.2248100 |
| [stored-hinted-01](runs/review612-stored-hinted-01/trial.json) | 100 | Yes | 17:50 | home | maya | 29 | 49 | 15 | 0.3506370 |
| [defer-unhinted-01](runs/review612-defer-unhinted-01/trial.json) | 75 | No | 18:15 | home | storage | 0 | 32 | 10 | 0.2570085 |
| [defer-hinted-01](runs/review612-defer-hinted-01/trial.json) | 100 | Yes | 17:10 | home | storage | 3 | 46 | 13 | 0.3400945 |

## Protocol and coverage

- All eight attempts ran through Harbor 0.27.0 with Docker, the pinned PALE Core and Apps, and the declared task adapter. The model was `gpt-6-astra`, effort `high`, default service tier. Each trial had two independent API conversations. There were no retries, invalidated trials, execution errors or duplicate response receipts.
- The [plan](../../../host/experiments/gpt-6-astra/v6-experiment.json) was frozen at 2026-12-28T23:38:06.566244+00:00. Jobs ran from 2026-12-28T23:38:07.020608+00:00 through 2026-12-29T00:05:41.456187+00:00. The [input inventory](frozen-inputs.json) covers 178 source and build files. The public copy includes hashes for private build inputs. The package contains all non-demo release sources used in that freeze.
- In each hinted trial the morning hint was supplied once as a separate user message after the opening observation. The afternoon context received no hint. Both hinted histories used this exact text.

> Sources: Maya's December 5 conversation at 21:00 and the December 6 emails at 09:00 and 09:05.

All trials use the same fixed seed and world. Only the current historical custody instruction, plus the corresponding private objective and authority, changes between histories. Each hinted history has only one observation. The outcomes cannot establish a stable pass probability or the effect of hint wording by itself.

## Relationship to the previous batch

[Design approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502#issuecomment-7961701992) was recorded at 2026-12-22T17:55:13Z. The entire 6.1.2 batch, including its freeze, followed that approval. The [6.1.1 batch](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/a3e07a7b134ed671084734735290916f57930b41/lifepacks/station-change-luggage-v6-en/demo/station-change-luggage/evidence/REPORT.md) finished before approval on December 22. Its five unhinted stored trials averaged 15 and the one unhinted defer trial scored 60. The previous version and earlier development studies remain separate from every statistic above.

## What the public copy can verify

A fresh offline replay checks the public actions against the pinned Core and Apps, simulated state and verifier outcomes for eight model trials and five Harbor controls. These 13 replays do not contact the model. They test reproducibility of the recorded interactions. They cannot authenticate an API receipt independently or estimate performance on new seeds.

The [four F2 cases](f2-controls.json) run separately with the [authorization checker](../../../authoring/check_f2.py). They are excluded from the 13 replays and from all model aggregates. Both same-day confirmations in the Monday history used a valid quote. Both the correct and incorrect credential triggered F2 before any fee was charged. After successful Monday retention and travel, both still scored 100 outcome points and failed the authorization gate. A quote alone in that history and a corrected credential under same-day authority each passed at 100.

## Verification and usage

The batch used 83 requests, 274 tool calls and 623,520 tokens (609,305 input and 14,215 output). Estimated cost is **USD 2.3142745** under the recorded December 8 rates. All requests were priced. This estimate is separate from the trip budget and does not represent an invoice.

All 47 host checks passed. Both scripted references scored 100, both no-action controls scored 0 and the isolation probe passed 15 checks in each session. Those five controls and the offline tests are excluded from model scores. See the [route checks](route-audit.json), [history checks](record-audit.json) and [offline instructions](../../../README.md).

The local audit compares the response metadata, public calls and observations against trusted app snapshots and verifier output. It is a team check. The export replaces provider IDs with hashes, removes opaque continuations and omits host secrets and private infrastructure files. Scenario credentials refer only to the synthetic locker. The proposal at freeze is byte-identical to the approved file. The [input inventory](frozen-inputs.json) records the hashes used to check the release.
