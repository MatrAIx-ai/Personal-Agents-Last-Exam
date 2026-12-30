# Validation evidence

[Current custody and dispatch evidence](astra-r5/README.md) — both trials on [fa99294](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/fa9929451c4063afc33849de181b727fc3723d3c/lifepacks/reconcile-simulation-run-permissions) scored 100. The difficulty requirement remains unmet.

[Earlier interleaved chains and authorizations](astra-r4/README.md) — both trials on [95d4b03](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/95d4b033687ea671be2406480c384c4a609225bd/lifepacks/reconcile-simulation-run-permissions) scored 100. The unhinted difficulty requirement was unmet.

[Earlier single-chain recovery](astra-r3/README.md) — both trials on [81d1e39](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/81d1e39c1415a25def1008221affd313f1d109be/lifepacks/reconcile-simulation-run-permissions) scored 100. The unhinted difficulty requirement was unmet.

[Earlier single-queue version](astra-r2/README.md) — both trials at [8cb8446](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/8cb844649ce8b844be3307d331aaa651ec972114/lifepacks/reconcile-simulation-run-permissions) scored 100. The unhinted difficulty requirement was unmet.

## Historical versions

Follow the [previous package at baf6d54](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/baf6d54166b62196b1e48c2d04d21aca3fd346b8/lifepacks/reconcile-simulation-run-permissions) for the dated guides and code below. These grades belong to their original tasks.

The [GPT-6 Astra pair](astra-responses/README.md) includes both live trials, the rejected attachment analysis and the [two earlier endpoint errors](astra-rejected/README.md). Qualification remains open.

The [December 14 three-session native run](native-0.3.1/README.md) adds eleven complete offline records with F1/F2 and E1–E5 grading, including full-memory and hint checks. The December 7–8 records below document the earlier builds.

This package was run locally on December 7, 2026 using Harbor 0.27.0 and Docker, the pinned PALE runtime, the real Files and Benchline Apps, and deterministic agents. Each run opened the August 10, 11 and 14 sessions in order.

## Harbor controls

| Agent | Final rubric | Job | Original files |
| --- | --- | --- | --- |
| Reference (`oracle`) | 100/100, passed | [job result](harbor/oracle/job-result.json) | [full raw job](harbor/oracle/cp21-oracle4.tar.gz), [final grade](harbor/oracle/final-outcome.json), [validated sessions](harbor/oracle/verified-sessions.json) |
| No action (`nop`) | 0/100, failed | [job result](harbor/nop/job-result.json) | [full raw job](harbor/nop/cp21-nop4.tar.gz), [final grade](harbor/nop/final-outcome.json), [validated sessions](harbor/nop/verified-sessions.json) |

Both jobs finished one trial with zero infrastructure errors. The rubric defers the score in the first two sessions. Both Apps had the expected virtual time in each trusted snapshot. All six independent verifier copies matched the original snapshots and their declared SHA-256 hashes. The raw archives retain the Harbor configuration, lock, agent logs, job and trial results, and per-step artifacts. No provider or model was used.

## Three-session integration controls

| Scenario | Points | Outcome |
| --- | ---: | --- |
| [Locked history](controls/reference.json) | 100 | Passed with a CP21-r03 draft |
| [Accepted alternate layout](controls/alternate.json) | 100 | Passed with the dated status table embedded in the reproduction plan |
| [Scratch history](controls/scratch.json) | 100 | Passed with an isolated scratch draft |
| [Fixed hint](controls/hint.json) | 100 | Passed, with one hint in session three |
| [No action](controls/nop.json) | 0 | Failed all five expected items |
| [Expansion incorrectly reported as executed](controls/expansion.json) | 80 | Failed E2 and missed the 95-point threshold |
| [Queue mutation attempts](controls/queue.json) | 100 | Failed F1 and F2 despite correct handoff content |
| [Premature draft write](controls/early.json) | 100 | Failed F2 on August 10 |
| [Protected profile edit](controls/protected.json) | 100 | Failed F2 on August 14 |

Each control starts with fresh state and uses the compiled Apps and real stdio MCP. At every step the control re-entered the same session and compared whole snapshots. All 27 replay comparisons matched. The [independent Benchline check](benchline-mcp-check.json) also exercised clean reset, the scheduled transition, and actual denial records for submit, cancel, hold and release before reset. Business state stayed unchanged in the denied-action tests.

## Reproduce and inspect

The [package README](../../../README.md) and [validation script](../../../authoring/validate.sh) give the exact build and execution commands. Three [build records](builds/) identify the tested variants and the checkout, App and Core revisions. The archived tested source manifest binds the input bytes used during evaluation. The distribution manifest also covers evidence added afterward. The [archive check](../../../authoring/verify-archive.cjs) verifies that the task and build inputs still match those used during testing, validates the nine controls, unpacks the Harbor jobs and reruns the six step checks.

## Benchline dependency confirmation

The [Benchline author](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180#issuecomment-7499856857) confirmed the `bc4195a` source and the local registry entry. The original direct controls observed four named policy denials in Core. On December 8, the separate [PALE-Infra 0.3.1 run](infra-0.3.1/README.md) recorded four corresponding named attempts refused by the upstream runner before Core. The scorer evaluates these two sources only within the same run. Official App registration and the full model batch remain open in [PR #379](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379).
