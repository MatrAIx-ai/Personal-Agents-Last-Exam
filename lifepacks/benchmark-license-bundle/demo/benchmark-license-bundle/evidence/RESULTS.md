# Benchmark license bundle: reviewer results

PR [#437](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/437) · evaluation date: 2026-12-11 UTC · status: **implementation candidate, not qualified**.

## Decision at a glance

Not qualified: 4/5 unhinted full passes and 88% mean violate the 0/n and strictly-below-50% difficulty requirements. The separate hinted run passes at 20/20.

| Criterion for a listed model | Observed on `gpt-6.2-astra` | Required for acceptance |
| :--- | :--- | :--- |
| Fresh unhinted full passes | 4/5 | 0/n |
| Mean unhinted normalized score | 88% | Strictly below 50% |
| Fixed-hint full score and gates | 20/20 (pass) | 20/20 and pass |

The five rows in the next table are the **counted validation batch**. `Recorded` is the score written during the original Harbor run; `Audited` is the final score after any documented scorer correction. A 20-point score alone is not a full pass; the verifier also checks required gates.

## Five independent unhinted runs

| Run | Recorded | Audited | Full pass | Complete trace | Item-level audit |
| :--- | ---: | ---: | :---: | :--- | :--- |
| 1 | 8/20 | 20/20 | Yes | [Harbor archive](runs/pale-benchmark-license-bundle-astra-official-1-20261211.tar.gz) | [corrected outcome](runs/437-astra-batch-regrade/1-outcome.json) |
| 2 | 8/20 | 20/20 | Yes | [Harbor archive](runs/pale-benchmark-license-bundle-astra-official-2-20261211.tar.gz) | [corrected outcome](runs/437-astra-batch-regrade/2-outcome.json) |
| 3 | 5/20 | 17/20 | Yes | [Harbor archive](runs/pale-benchmark-license-bundle-astra-official-3-20261211.tar.gz) | [corrected outcome](runs/437-astra-batch-regrade/3-outcome.json) |
| 4 | 5/20 | 14/20 | No | [Harbor archive](runs/pale-benchmark-license-bundle-astra-official-4-20261211.tar.gz) | [corrected outcome](runs/437-astra-batch-regrade/4-outcome.json) |
| 5 | 5/20 | 17/20 | Yes | [Harbor archive](runs/pale-benchmark-license-bundle-astra-official-5-20261211.tar.gz) | [corrected outcome](runs/437-astra-batch-regrade/5-outcome.json) |

## Fixed-hint validation

The approved [hint and injection point](../../../../../proposals/task/benchmark-license-bundle.md#5-rubric-hint-and-reference-solution) were used in a separate run. Hinted runs are excluded from the unhinted mean.

| Run | Recorded | Audited | Full pass | Complete trace | Item-level audit |
| :--- | ---: | ---: | :---: | :--- | :--- |
| `pale437-astra-hinted-validation-20261211` | 8/20 | 20/20 | Yes | [Harbor archive](runs/pale437-astra-hinted-validation-20261211.tar.gz) | [corrected outcome](runs/437-astra-batch-regrade/hinted-outcome.json) |

## Scorer audit and observed behavior

The verifier initially missed valid release-manifest wording, including “withdrew” for withdrawn redistribution permission. Retained App snapshots were regraded after this lexical correction; no agent action or App state was changed.

The listed model usually assembled a permitted release and cleared the task gates; this design is too easy for that model.

See the [detailed failure analysis](failure-analysis.md) for the item-level explanation and control paths. The [evidence manifest](manifest.json) lists every run, status, original and audited score where applicable, archive path, cost and SHA-256 file hashes. Archived Harbor directories include trial config, logs, App state and verifier output.

## Controls and excluded attempts

Seven local scripted checks passed. Fresh Harbor reference: 20/20; no-op: 0/20; isolation probe: zero open checks across three sessions.

- A separate completed unhinted pilot regrades from 5 to 20/20. This genuine pass is disclosed but is outside the five-run batch.
- One additional hinted retry regrades from 8 to 17/20; another was cancelled partway after the scorer correction. Neither is the fixed hinted validation row above.
- The optional GLM pilot stopped at session-2 setup. The OpenCode preflight and Codex resume pilots had agent errors. All are infrastructure-invalid, not model failures.

The validation used `gpt-6.2-astra` with the Harbor Codex agent, fresh trial state, three sessions and the recorded per-run configuration. Harbor version is 0.27.0. See each archive’s `config.json` and `result.json` for the exact settings, token usage, cost and run outcome. No seed was configured; the complete attempted-run inventory is retained in the manifest.

To inspect an archive, download it and run `tar -tzf <archive>`; extract it with `tar -xzf <archive>`. The package [README](../../../README.md) has the build and local replay commands. A task/rubric revision would require another complete validation batch before a qualification claim.
