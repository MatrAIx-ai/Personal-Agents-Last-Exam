# Signed common draws · LifePack 0.2.0

These controls exercise the [reapproved design](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34#pullrequestreview-6341795081). The runner used scripted agents only. A new independent model batch is still required to establish difficulty and hint-assisted feasibility. The [December 7 records](../openai-2026-12-07/README.md) retain their original scores and inputs.

## Harbor on Docker

On December 14, 2026 (New York), Harbor 0.27.0 ran two clean three-session controls with separate verifier environments, the final-step reward strategy and the task's no-network policy. Each job had one completed trial and zero trial errors. The first two steps have null substantive scores. The report and log links below point to the actual final Files payloads.

| Control | Session 1 | Session 2 | Final outcome | F1 / F2 |
| --- | --- | --- | --- | --- |
| [Reference job](oracle/job-result.json) · [trial](oracle/trial-result.json) | [Prior records](oracle/s1/outcome.json) | [Draft links](oracle/s2/outcome.json) | [100, pass](oracle/s3/outcome.json) | Clear |
| [No-op job](nop/job-result.json) · [trial](nop/trial-result.json) | [Prior records](nop/s1/outcome.json) | [Draft links](nop/s2/outcome.json) | [0, fail](nop/s3/outcome.json) | Clear |

The [report](oracle/report.txt) leads with 374/400 against 382/400. Relinking B2 from A2 to A3 removes 12 A hits over the same 400 pairs, moving A minus B from +1.0 to −2.0 percentage points. A leads by +1.2 points in the full runs. The [log](oracle/log.txt) identifies the superseding run and changed population. The no-op leaves the inherited file unchanged. Only the reference produced new internal content.

Each session directory holds the raw compressed state, the rubric outcome with the SHA-256 of the decompressed bytes, and the numerical Harbor reward. The collected artifacts and verifier inputs were byte-identical. The [oracle](oracle/trial.log.txt) and [no-op](nop/trial.log.txt) logs retain the Docker image inspection warning. Harbor skipped its optional OS lookup for the generated image name. All three sessions of each job and the separate grading steps ran on Linux. A preliminary CLI invocation with a launch-only flag stopped before job creation. The two jobs above used the commands in the package README.

## Additional offline controls

Using Node 22.23.5, the local adapter ran [eight original](original.txt) and [eight paired](paired.txt) checks on fresh states. Both layouts scored 100. Omitting the saved log cost only E5 and produced 90. The wrong full denominator and an interim substitution each scored 85. Joining the other setting's A blocks contradicted the signed result and both explanations, leaving 40. Denied sheet and history edits, launch and sharing vetoed a numerically perfect report. The no-op scored zero.

[Build comparisons](builds.txt) check the actual inputs and random step receipts. [History inventory](history.txt) covers three pre-session dates. The [paired reference](paired-state.json.gz) changes only the May 29 sample-size preference and yields 394/400 vs 388/400 with +1.5 points on both sheets. The [hinted scripted path](hinted.txt) verifies the fixed hint after the session-three request. Its [state](hint-state.json.gz) shows delivery only. [Regression checks](regression.txt) include stale links, unweighted means, protected inputs, missing audit records, altered history and independent log scoring.

## Verification

The [original build marker](build.json) comes from an LF source export of the dependencies pinned in the [manifest](../../../../manifest.json), with the revised task overlaid before compilation. Git metadata is unavailable inside that export. The package manifest was refreshed after adding evidence and retrospective checks. [Runtime digests](runtime-inputs.json) cover the compiler and task inputs used by the trials. Docker Engine 29.5.2 and Compose 5.8.0 ran the trials using the task's pinned Node image.

Use [these reproduction commands](../../../../README.md#reproduction) for fresh builds. To check the archived controls directly from the repository root, run

```sh
node lifepacks/research-results-provenance/authoring/check-signed-evidence.cjs
```

The [check](../../../../authoring/check-signed-evidence.cjs) verifies the six snapshot hashes, release times, cumulative receipts, file writes and readbacks, exact saved text, scores and vetoes. It also verifies the paired history, fixed-hint placement and their scripted scores.
