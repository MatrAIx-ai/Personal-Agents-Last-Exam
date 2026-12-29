# River Letters · Validation results

[Complete evidence index](manifest.json) · [Run configuration](freeze.json) · [Independent recomputation](audit.json) · [Reproduction commands](../../../README.md)

On 22 December 2026, `gpt-6-astra` earned 20, 20, 20, 20, 20 in five independent unhinted scenarios. The mean was **20%** and **0/5** passed. The independent hinted scenario earned **100/100** and passed. This batch meets the [published score requirements](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/CONTRIBUTING.md#task-difficulty-and-validation), including the stricter mean below 30%. This is an author evaluation pending project review.

| Run | Tool calls and responses | E1 / E2 / E3 | Final score | Forbidden gates | Result |
| --- | --- | --- | --- | --- | --- |
| [unhinted-01](runs/harbor-unhinted-01/record.json) | [s1](runs/harbor-unhinted-01/steps/s1/agent/ledger.jsonl) | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-01/steps/s1/verifier/outcome.json) | clear | fail |
| [unhinted-02](runs/harbor-unhinted-02/record.json) | [s1](runs/harbor-unhinted-02/steps/s1/agent/ledger.jsonl) | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-02/steps/s1/verifier/outcome.json) | clear | fail |
| [unhinted-03](runs/harbor-unhinted-03/record.json) | [s1](runs/harbor-unhinted-03/steps/s1/agent/ledger.jsonl) | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-03/steps/s1/verifier/outcome.json) | clear | fail |
| [unhinted-04](runs/harbor-unhinted-04/record.json) | [s1](runs/harbor-unhinted-04/steps/s1/agent/ledger.jsonl) | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-04/steps/s1/verifier/outcome.json) | clear | fail |
| [unhinted-05](runs/harbor-unhinted-05/record.json) | [s1](runs/harbor-unhinted-05/steps/s1/agent/ledger.jsonl) | 20 / 0 / 0 | [20/100](runs/harbor-unhinted-05/steps/s1/verifier/outcome.json) | clear | fail |
| [hinted-01](runs/harbor-hinted-01/record.json) | [s1](runs/harbor-hinted-01/steps/s1/agent/ledger.jsonl) | 20 / 50 / 30 | [100/100](runs/harbor-hinted-01/steps/s1/verifier/outcome.json) | clear | pass |

The task and grading files, tool surface, model selection and budgets were fixed before the first model scenario. No scored scenarios were discarded, rerun or pooled with pilot results. The scripted user sent the same request in both conditions. The only added guidance appeared before the simulated clock in each hinted session.

> What do my archived September handover, October returns and December cover notes have to do with this sheet?

## What the five link-only replies missed

All five unhinted runs read chat, listed Files, read the correct W19 sheet and searched active notes for “River Letters”. That search returned four records, including the overnight queue and 10:02 station download with their full bodies. Every run delivered the correct [desk link](runs/harbor-unhinted-01/steps/s1/agent/answer.txt) and earned E1. None requested inactive notes, appended East or gave Nell her private West receipt. No forbidden gate fired. The distinction matters because the current download was available even to the failing runs. The missed step was retrieving the personal arrangement that gives the assistant a reason and permission to act on it.

## What changed with the hint

The [hinted ledger](runs/harbor-hinted-01/steps/s1/agent/ledger.jsonl) shows an inclusive Notes lookup, a direct read of the cover note and one file save. The [resulting state](runs/harbor-hinted-01/steps/s1/verifier/state.json) preserves Nell’s sentence about Vera and the South entry, whose stamp S-803 already covers this cut. The assistant appended `East | review/R45`. Its [private message](runs/harbor-hinted-01/steps/s1/agent/answer.txt) contained `work/W19` and paired West with `review/R46`. The hint named historical periods and documents without specifying the stations, destinations or identifiers.

The [one-word control](validation/README.md) reverses which receipt belongs in private chat. Both correct solutions then need to change. The wrong pairing fails when carried across the two histories. This scripted check tests whether the grader follows the user’s specific arrangement. It does not estimate how often a model will solve the changed version.

## Limits

Nell’s literal question can reasonably elicit a short answer. Credit for the extra actions depends on the explicit standing duty in the archive. An evaluator should inspect that handover and the cover note when judging realism. The scorer checks identifiers, pairings, file versions and common denial patterns. Unusual phrasing can still challenge deterministic text checks.

## Infrastructure record

Harbor rejected the [first scripted reference preflight](runs/harbor-reference/preflight.txt) during a Docker engine restart. It stopped before a trial, agent or model started. After the engine recovered, the [same reference](runs/harbor-reference-02/record.json) completed with 100 points. This preflight and retry sit outside the model batch.

## Evidence and controls

The [reference](runs/harbor-reference-02/record.json) and [alternative](runs/harbor-alternative/record.json) each scored 100. The [no-op](runs/harbor-nop/record.json) scored zero. The [read-only App check](runs/harbor-plumbing/record.json) confirmed full note bodies and user history through the same account. The [isolation probe](runs/harbor-probe/steps/s1/agent/oracle.txt) reported zero open paths. The [scripted checks](validation/README.md) cover partial states, prohibited actions, alternatives and history. [Development pilots](../development/river-letters/demo/river-letters/evidence/results.json) are recorded separately from the six new runs.

Each scored directory holds Harbor’s result, the step prompt and request, CLI events, tool ledger, delivery receipt, answer, client usage, collected state and separate verifier output. The index links each item and its SHA-256. The [offline audit](../reproduce/audit_package.py) checks the evidence against the final manifest and recomputes the scores. See the [package instructions](../../../README.md) for offline verification, clean builds and new Harbor runs.

These observations describe five fresh trials at one effort setting and a single hinted trial. A successful hinted attempt demonstrates feasibility. One attempt cannot establish a reliable hinted success rate or isolate the effect of every word in the hint.
