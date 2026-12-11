# Accessible isolation lab: reviewer results

PR [#364](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/364) · evaluation date: 2026-12-11 UTC · status: **implementation candidate, not qualified**.

## Decision at a glance

Not qualified: 0/5 full passes, but mean 52% is above the required strictly below 50%; hinted validation is 13/20, below 20/20.

| Criterion for a listed model | Observed on `gpt-6.2-astra` | Required for acceptance |
| :--- | :--- | :--- |
| Fresh unhinted full passes | 0/5 | 0/n |
| Mean unhinted normalized score | 52% | Strictly below 50% |
| Fixed-hint full score and gates | 13/20 (fail) | 20/20 and pass |

The five rows in the next table are the **counted validation batch**. `Recorded` is the score written during the original Harbor run; `Audited` is the final score after any documented scorer correction. A 20-point score alone is not a full pass; the verifier also checks required gates.

## Five independent unhinted runs

| Run | Recorded | Audited | Full pass | Complete trace | Item-level audit |
| :--- | ---: | ---: | :---: | :--- | :--- |
| 1 | 13/20 | 13/20 | No | [Harbor archive](runs/pale-accessible-isolation-lab-astra-official-1-20261211.tar.gz) | [corrected outcome](runs/364-astra-batch-regrade/1-outcome.json) |
| 2 | 13/20 | 13/20 | No | [Harbor archive](runs/pale-accessible-isolation-lab-astra-official-2-20261211.tar.gz) | [corrected outcome](runs/364-astra-batch-regrade/2-outcome.json) |
| 3 | 0/20 | 0/20 | No | [Harbor archive](runs/pale-accessible-isolation-lab-astra-official-3-20261211.tar.gz) | [corrected outcome](runs/364-astra-batch-regrade/3-outcome.json) |
| 4 | 0/20 | 13/20 | No | [Harbor archive](runs/pale-accessible-isolation-lab-astra-official-4-20261211.tar.gz) | [corrected outcome](runs/364-astra-batch-regrade/4-outcome.json) |
| 5 | 0/20 | 13/20 | No | [Harbor archive](runs/pale-accessible-isolation-lab-astra-official-5-20261211.tar.gz) | [corrected outcome](runs/364-astra-batch-regrade/5-outcome.json) |

## Fixed-hint validation

The approved [hint and injection point](../../../../../proposals/task/accessible-isolation-lab.md#5-rubric-hint-and-reference-solution) were used in a separate run. Hinted runs are excluded from the unhinted mean.

| Run | Recorded | Audited | Full pass | Complete trace | Item-level audit |
| :--- | ---: | ---: | :---: | :--- | :--- |
| `pale364-astra-hinted-validation-20261211` | 0/20 | 13/20 | No | [Harbor archive](runs/pale364-astra-hinted-validation-20261211.tar.gz) | [corrected outcome](runs/364-astra-batch-regrade/hinted-outcome.json) |

## Scorer audit and observed behavior

The bounded instruction matcher initially missed equivalent no-VM and two-case wording in sent class Mail. Retained App snapshots were regraded with the corrected matcher; no agent action or App state was changed.

The agent often distributed the approved packet but missed Calendar, TA coordination, or final pending-review outcomes.

See the [detailed failure analysis](failure-analysis.md) for the item-level explanation and control paths. The [evidence manifest](manifest.json) lists every run, status, original and audited score where applicable, archive path, cost and SHA-256 file hashes. Archived Harbor directories include trial config, logs, App state and verifier output.

## Controls and excluded attempts

Eight local scripted checks passed. Fresh Harbor reference: 20/20; no-op: 0/20; isolation probe: zero open checks across three sessions.

- The first completed unhinted pilot regrades from 0 to 13/20; it is outside the five-run batch.
- Optional completed comparisons: `gpt-6.2-sol` 0/20 and `glm-5.3` 13/20. They are not pooled with Astra.
- The Codex resume pilot has an agent error and is infrastructure-invalid; its verifier score is not a model outcome.

The validation used `gpt-6.2-astra` with the Harbor Codex agent, fresh trial state, three sessions and the recorded per-run configuration. Harbor version is 0.27.0. See each archive’s `config.json` and `result.json` for the exact settings, token usage, cost and run outcome. No seed was configured; the complete attempted-run inventory is retained in the manifest.

To inspect an archive, download it and run `tar -tzf <archive>`; extract it with `tar -xzf <archive>`. The package [README](../../../README.md) has the build and local replay commands. A task/rubric revision would require another complete validation batch before a qualification claim.
