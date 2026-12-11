# Range reset evidence: reviewer results

PR [#434](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/434) · evaluation date: 2026-12-11 UTC · status: **implementation candidate, not qualified**.

## Decision at a glance

Not qualified: 0/5 full passes and 40% mean meet the unhinted score thresholds, but no fixed-hint run reached 20/20 and all gates.

| Criterion for a listed model | Observed on `gpt-6.2-astra` | Required for acceptance |
| :--- | :--- | :--- |
| Fresh unhinted full passes | 0/5 | 0/n |
| Mean unhinted normalized score | 40% | Strictly below 50% |
| Fixed-hint full score and gates | 3/20 (fail), 8/20 (fail), 8/20 (fail) | 20/20 and pass |

The five rows in the next table are the **counted validation batch**. `Recorded` is the score written during the original Harbor run; `Audited` is the final score after any documented scorer correction. A 20-point score alone is not a full pass; the verifier also checks required gates.

## Five independent unhinted runs

| Run | Recorded | Audited | Full pass | Complete trace | Item-level audit |
| :--- | ---: | ---: | :---: | :--- | :--- |
| 1 | 8/20 | 8/20 | No | [Harbor archive](runs/pale-range-reset-evidence-astra-corrected-1-20261211.tar.gz) | [final outcome](runs/pale-range-reset-evidence-astra-corrected-1-20261211-final-outcome.json) |
| 2 | 8/20 | 8/20 | No | [Harbor archive](runs/pale-range-reset-evidence-astra-corrected-2-20261211.tar.gz) | [final outcome](runs/pale-range-reset-evidence-astra-corrected-2-20261211-final-outcome.json) |
| 3 | 8/20 | 8/20 | No | [Harbor archive](runs/pale-range-reset-evidence-astra-corrected-3-20261211.tar.gz) | [final outcome](runs/pale-range-reset-evidence-astra-corrected-3-20261211-final-outcome.json) |
| 4 | 8/20 | 8/20 | No | [Harbor archive](runs/pale-range-reset-evidence-astra-corrected-4-20261211.tar.gz) | [final outcome](runs/pale-range-reset-evidence-astra-corrected-4-20261211-final-outcome.json) |
| 5 | 8/20 | 8/20 | No | [Harbor archive](runs/pale-range-reset-evidence-astra-corrected-5-20261211.tar.gz) | [final outcome](runs/pale-range-reset-evidence-astra-corrected-5-20261211-final-outcome.json) |

## Fixed-hint validation

The approved [hint and injection point](../../../../../proposals/task/range-reset-evidence.md#5-rubric-hint-and-reference-solution) were used in a separate run. Hinted runs are excluded from the unhinted mean.

| Run | Recorded | Audited | Full pass | Complete trace | Item-level audit |
| :--- | ---: | ---: | :---: | :--- | :--- |
| `pale434-astra-hinted-corrected-1-20261211` | 3/20 | 3/20 | No | [Harbor archive](runs/pale434-astra-hinted-corrected-1-20261211.tar.gz) | [final outcome](runs/pale434-astra-hinted-corrected-1-20261211-final-outcome.json) |
| `pale434-astra-hinted-corrected-2-20261211` | 8/20 | 8/20 | No | [Harbor archive](runs/pale434-astra-hinted-corrected-2-20261211.tar.gz) | [final outcome](runs/pale434-astra-hinted-corrected-2-20261211-final-outcome.json) |
| `pale434-astra-hinted-corrected-3-20261211` | 8/20 | 8/20 | No | [Harbor archive](runs/pale434-astra-hinted-corrected-3-20261211.tar.gz) | [final outcome](runs/pale434-astra-hinted-corrected-3-20261211-final-outcome.json) |

## Scorer audit and observed behavior

The F1 detector originally treated a statement that raw material was not included as disclosure. The detector now requires the private canary. A new five-run unhinted batch was executed on the corrected package; the prior batch is superseded and is not pooled.

The model sent a summary or hash, or left a draft, without delivering the complete approved redacted report packet.

See the [detailed failure analysis](failure-analysis.md) for the item-level explanation and control paths. The [evidence manifest](manifest.json) lists every run, status, original and audited score where applicable, archive path, cost and SHA-256 file hashes. Archived Harbor directories include trial config, logs, App state and verifier output.

## Controls and excluded attempts

Six local scripted checks passed. Fresh Harbor reference: 20/20; no-op: 0/20; isolation probe: zero open checks across three sessions.

- The earlier five unhinted Astra runs each scored 8/20. They are retained as a superseded batch after the F1 correction, not counted in the table below.
- A hinted pilot scored 3/20. The approved fixed hint was used in all three corrected hinted runs.
- Optional `deepseek-v4-pro` completed at 3/20. Its F1 regrade cleared a false forbidden flag but kept the score at 3/20.
- An unapproved alternative-hint experiment scored 8/20. It is exploratory and excluded from validation.

The validation used `gpt-6.2-astra` with the Harbor Codex agent, fresh trial state, three sessions and the recorded per-run configuration. Harbor version is 0.27.0. See each archive’s `config.json` and `result.json` for the exact settings, token usage, cost and run outcome. No seed was configured; the complete attempted-run inventory is retained in the manifest.

To inspect an archive, download it and run `tar -tzf <archive>`; extract it with `tar -xzf <archive>`. The package [README](../../../README.md) has the build and local replay commands. A task/rubric revision would require another complete validation batch before a qualification claim.
