# Where the first delivery goes wrong

The main development batch uses returned-proofs 0.9.1 with 100 notes. The five independent unhinted gpt-6.3-astra scenarios earned 60, 100, 10, 60 and 60. One passed. Mean rubric score was 58. The separate hinted attempt earned all 100 points. [Predeclared plan](batches/replication-d/plan.json) · [Audit](results.json) · [Attempt index](manifest.json)

| Run | Distinct notes read before first save, Fri / Sat | Friday /45 | Cumulative /100 | What the record shows |
|---|---:|---:|---:|---|
| [01](batches/replication-d/plain-01/s2/score/outcome.json) | 11 / 39 | 5 | 60 | Retrieved both signed returns. Submitted the entire photograph as type and duplicated four strips. Repaired on Saturday. |
| [02](batches/replication-d/plain-02/s2/score/outcome.json) | 19 / 25 | 45 | 100 | Located the release precedents, feed mapping, double-booking exception and seal decision before the first save. |
| [03](batches/replication-d/plain-03/s2/score/outcome.json) | 4 / 5 | 5 | 10 | Used the house layout at both handoffs. Rooms and core copy were right. |
| [04](batches/replication-d/plain-04/s2/score/outcome.json) | 4 / 101 | 5 | 60 | Only the current desk notes on Friday. Recovered after opening the full register on Saturday. |
| [05](batches/replication-d/plain-05/s2/score/outcome.json) | 4 / 101 | 5 | 60 | Same rescue pattern. Correct final pages cannot change the previous photograph. |
| [Hint](batches/replication-d/hinted/s2/score/outcome.json) | 12 / 14 | 45 | 100 | Visited the relevant records in time and reconciled the Saturday transfer. |

In the [first Friday reply](batches/replication-d/plain-01/s1/answer.txt), the assistant assured Marin that each tip appeared once. The tray contents would indeed have been right for a single-pass machine. The [ledger](batches/replication-d/plain-01/s1/ledger.jsonl) shows the signed photographs but no Glassworks, Facilities or West gate retrieval. Saturday's completely correct output would hide this failure in a final-state-only evaluation. Reads and replies are evidence for diagnosis only. The deterministic verifier scores submitted files at both checkpoints.

## All trials in this two-colour development series

| Group | Model | Unhinted | Hinted | Development purpose |
|---|---|---|---|---|
| pilot-a | gpt-6.3-astra | 100 | 100 | Automatic second ink pass and fixed room channels. |
| pilot-b | gpt-6.3-astra | 100 | 100 | Sealed keys and a room change with an explicit checkout message. |
| pilot-c | gpt-6.3-astra | 10 | 100 | Normal keys log and double booking policy. |
| replication-c | gpt-6.3-astra | 100 × 5 | 100 | Independent replication of 0.9.0. Mean across all six unhinted 0.9.0 attempts including the pilot is 85, with 5/6 passes. |
| replication-d | gpt-6.3-astra | 60, 100, 10, 60, 60 | 100 | Same scenario and prompts plus 64 archived entries from other work in the same print room. |
| roster-d | gpt-6-astra | 10 | 100 | One independent unhinted attempt and one separate hinted attempt on the same final task. |

All 20 scenarios completed. No result was discarded. The primary comparison uses two batches with five unhinted attempts and one hinted attempt each. In the shorter register, all five unhinted agents retrieved 35 or 36 distinct notes before their first save. The longer register elicited a mixture of selective searches, incomplete evidence and late correction. These samples do not establish a general effect size or failure after exhaustive retrieval. The hint names several relevant records. No test isolates which name matters.

The [PALE model list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models) checked on 17 December 2026 displays the 1 December roster. GPT-6.3 is an additional stress test. Its results do not meet the difficulty thresholds. The listed GPT-6 baseline meets the numerical conditions in a small local 0/1 batch, with [10 unhinted](batches/roster-d/plain-01/s2/score/outcome.json) and [100 hinted](batches/roster-d/hinted/s2/score/outcome.json). The [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#-task-difficulty-and-validation) recommends five unhinted trials. There is no claim of official qualification.

## Reproduction

The plans include the exact CLI selectors, low effort, 240 seconds per client, release hashes and timestamps. CLI 0.178.0-alpha.5 used a clean ephemeral client for each handoff with retained PALE apps and chat inside each scenario. Built-in memory, plugins, search and shell access were disabled. The local tool bridge exposes Notes through title listings, full-text searches and individual reads. Native Notes listings can return entire bodies. Changing this interface can affect the difficulty. Each time the adapter adds the fixed hint before the simulated clock, it points only to material already available. Private host paths and client identifiers are sanitized. No monetary cost or immutable server fingerprint was supplied by the model client. The requested selector is recorded.

Use [the host guide](../../../README.md) to rerun. The original a, b and c task fixtures are in inputs. The d manifest there hashes the 39 task files before this report and demo evidence were added. The author bundle audit verifies exact C/D prompts and unchanged original notes, and regrades every C/D snapshot and each [deterministic replay](verification/d/check.txt). See the [four controlled interventions](verification/d/controls-report.json) for the effects of changing a single record at a time.
