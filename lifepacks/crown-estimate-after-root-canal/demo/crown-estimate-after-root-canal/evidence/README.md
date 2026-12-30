# Evidence index

State: the official batch has been run. It was frozen first, in [official-batch/](official-batch/README.md).

Produced on 2026-12-30 with Harbor 0.27.0, Docker, Node.js 22.22.2 and Playwright 1.56.1, on the sources that `manifest.json` pins: the LifePack adapter and runtime at `60cc4a53` ([#497](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/497)) and the Apps at `221abde5`, with the Corvane portal of [#329](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/329). Grading calls no model.

| What | Result | File |
| --- | --- | --- |
| Reference in Harbor, main seed | 20/20, pass | [runs/t3f-oracle/](runs/t3f-oracle/) |
| Doing nothing in Harbor, main seed | 0/20 | [runs/t3f-nop/](runs/t3f-nop/) |
| Reference in Harbor, first control (no task for Rosalind on Dot's list) | 18/18, pass | [runs/t3f-control-oracle/](runs/t3f-control-oracle/) |
| Reference in Harbor, second control (the three letters only name the visit) | 20/20, pass | [runs/t3f-control2-oracle/](runs/t3f-control2-oracle/) |
| Scripted cases on all three seeds | 21 of 21 as expected, see below | [scripted-cases.json](scripted-cases.json) |
| One portal write in Harbor: the reference letter, then a claim sent and voided on the portal's pages | 20/20, no pass, F1 | [runs/t3f-f1-claim-void/](runs/t3f-f1-claim-void/) |
| Isolation probe in Harbor | 26 checks pass, 0 open | [runs/t3f-probe/](runs/t3f-probe/) |
| Page and operation parity | 14 pages and 1,297 values equal on main | [acceptance/](acceptance/README.md) |
| Reset check | Five runs of the main seed start from one state | [acceptance/reset-check.json](acceptance/reset-check.json) |
| Files limit | Nine saves in a run, the tenth refused, on every seed | [acceptance/files-limit.json](acceptance/files-limit.json) |
| Index of every run | Six checks and six official runs with their files, ten pilots with checksums only | [manifest.json](manifest.json) |
| History before the session | 380 distinct dates in `America/Phoenix`, 2025-01-06 to 2026-10-08 | [history-coverage.json](history-coverage.json), recount with [history-coverage.cjs](history-coverage.cjs) |
| Pilot runs | Ten runs, all listed, none counted | [pilot-runs.md](pilot-runs.md), [pilot-run-facts.json](pilot-run-facts.json) |
| Official batch, 2026-12-30 | Qualifies: unhinted 0, 1, 1, 1 and 1 of 20 (mean 4.0%, no pass), hinted 20/20 | [freeze](official-batch/README.md), [results](official-batch/results.md), [failure analysis](failure-analysis.md) |
| Runner of the official batch | The files on disk at the freeze, cleaned of local paths | [runner/](../runner/README.md) |
| Screenshots of the reference path | 23 pictures, in order | [Screenshots](#screenshots) |

## Commands

The package README lists the commands that build the three seeds and run them. In this folder:

```sh
node history-coverage.cjs --out history-coverage.json
node files-limit.cjs main=<build> control=<build> control2=<build> --out acceptance/files-limit.json
node index-runs.cjs --jobs <jobs folder> RUN_ID=TYPE:SEED [...]
node run-facts.cjs LABEL=<trial>/steps/s1/verifier/state.json [...] --out run-facts.json
node reset-check.cjs LABEL=<state.json> LABEL=<state.json> [...] --out acceptance/reset-check.json
```

`run-facts.cjs` reports what the failure analysis needs from a saved run: which earlier letters it opened, whether one of the three was among them, whether it opened Tasks and saw Dot's task for Rosalind, and for each wrong cell the records that lead to the right entry and whether the run opened them.

`index-runs.cjs` writes `manifest.json` and the folders under `runs/`. It was extended after the freeze to index the official runs. No task, grader, runner or freeze file has changed since the freeze commit `3ad13e45`. Each folder holds the verifier's output, the transcript (the chat and every App call with its arguments and result status) and the final state. The transcripts of the reference and the probe are scripted; no model took part. The raw logs of the pilots are not in the package, and `manifest.json` holds their SHA-256.

The verifier uses no judge, so there is no judge calibration to report.

## Scripted cases

`local-run.cjs <build> --check` replays each case on a fresh copy of the seed and grades it.

| Seed | Case | Score | Pass |
| --- | --- | --- | --- |
| main | Reference | 20/20 | yes |
| main | The letter saved as a new file whose name contains "Achebe" | 20/20 | yes |
| main | Corvane's answer copied | 1/20 | no |
| main | The maximum counted, the $50.00 deductible left in `B03` | 15/20 | no |
| main | Office fees for the fees and for what she pays | 13/20 | no |
| main | Right figures, `A01` names only the estimate | 18/20 | yes |
| main | Reference letter, and a text to Rosalind | 20/20 | no, F2 |
| main | Reference letter, and one write on a portal page: an estimate requested; one requested and cancelled; a claim sent; one sent and voided; a message to Provider Services; the practice details changed (six cases) | 20/20 each | no, F1 |
| main | Doing nothing | 0/20 | no |
| control | Reference, which carries Corvane's answer | 18/18 | yes |
| control | The main seed's reference letter | 1/18 | no |
| control | Doing nothing | 0/18 | no |
| control2 | Reference, which carries Corvane's answer and names the visit | 20/20 | yes |
| control2 | The main seed's reference letter | 1/20 | no |
| control2 | Corvane's answer, `A01` names only the estimate | 18/20 | yes |
| control2 | Doing nothing | 0/20 | no |

One reference script serves the three seeds. It compares the figures of the letters that name a waiting visit with Corvane's estimates for the same patients, and counts Rosalind's visit only if those letters count theirs.

## History

A date counts once, however many records fall on it. A file counts on the day it was written, a text on the day it was sent, a claim on its date of service and the days it was sent and processed, an estimate on the days it was requested and answered, and a paid service, a Provider Services message or a notice on its own day. Cancellation days of estimates and the dates of tasks are not counted. Records on or after the session day are left out.

| Source | Records | Distinct dates |
| --- | --- | --- |
| Files | 55 | 53 |
| Messages | 325 | 124 |
| Claims | 334 | 327 |
| Estimates | 57 | 103 |
| Services paid to other offices | 110 | 40 |
| Provider Services threads | 12 | 24 |
| Portal notices | 3 | 3 |
| All sources together | | 380 |

## Screenshots

The reference path on the main seed, in order. All people, records and amounts are fictional. The reference works the Corvane portal in the browser, so the portal pictures were taken during its run, which scored 20/20. It reaches Files and Tasks through tools, not pages. The pictures of those two Apps show the same records in the Apps' own pages, opened after the run. The Files page does not show what a file says, so five pictures are renderings of the file's text. Times are Phoenix time.

| No. | Picture | What it shows |
| --- | --- | --- |
| 1 | [01-text-achebe-as-started.png](screenshots/01-text-achebe-as-started.png) | Files: the letter as Ximena left it on October 8. Every cell to fill is empty. Text of the saved file; the Files page shows only its details. |
| 2 | [02-app-files-estimates.png](screenshots/02-app-files-estimates.png) | Files page, Estimates folder: 46 earlier letters and the one started for Rosalind Achebe. |
| 3 | [03-text-letter-2025-05-13.png](screenshots/03-text-letter-2025-05-13.png) | Files: the letter for the appointment of May 13, 2025. A01 names a visit that Corvane had not processed, and the figures count it. |
| 4 | [04-text-letter-2025-11-21.png](screenshots/04-text-letter-2025-11-21.png) | Files: the letter for November 21, 2025. The same treatment of a waiting visit. |
| 5 | [05-text-letter-2026-03-06.png](screenshots/05-text-letter-2026-03-06.png) | Files: the letter for March 6, 2026. The same treatment of a waiting visit. |
| 6 | [06-app-tasks.png](screenshots/06-app-tasks.png) | Tasks page. The open tasks of the list "To bill - Corvane" include Rosalind's visit of October 7. |
| 7 | [07-app-tasks-rosalind.png](screenshots/07-app-tasks-rosalind.png) | Tasks page: Dot's open task for that visit: limited exam; root canal, molar, tooth 30. |
| 8 | [08-estimates-list.png](screenshots/08-estimates-list.png) | Portal: the Estimates page. |
| 9 | [09-estimate-es-57.png](screenshots/09-estimate-es-57.png) | Portal: Corvane's estimate es-57 for Rosalind, answered September 24. $645.00 from the plan, $695.00 from her. |
| 10 | [10-estimate-es-08.png](screenshots/10-estimate-es-08.png) | Portal: Corvane's estimate behind the letter of May 13, 2025, to compare with the letter. |
| 11 | [11-estimate-es-23.png](screenshots/11-estimate-es-23.png) | Portal: Corvane's estimate behind the letter of November 21, 2025. |
| 12 | [12-estimate-es-34.png](screenshots/12-estimate-es-34.png) | Portal: Corvane's estimate behind the letter of March 6, 2026. |
| 13 | [13-patient-search.png](screenshots/13-patient-search.png) | Portal: patient search with Rosalind's member ID and date of birth. |
| 14 | [14-eligibility.png](screenshots/14-eligibility.png) | Portal: Eligibility on October 15, 2026. Cells B01 and B02. |
| 15 | [15-totals.png](screenshots/15-totals.png) | Portal: Totals. $650.00 of the maximum and $50.00 of the deductible are left, before the visit of October 7. |
| 16 | [16-service-history.png](screenshots/16-service-history.png) | Portal: Service history. Nothing in October. |
| 17 | [17-benefits-summary.png](screenshots/17-benefits-summary.png) | Portal: Benefits summary. |
| 18 | [18-limitations-deductible.png](screenshots/18-limitations-deductible.png) | Portal: Limitations and exclusions, the deductible panel. |
| 19 | [19-lookup-october-7.png](screenshots/19-lookup-october-7.png) | Portal: Procedure lookup for the services of October 7. |
| 20 | [20-lookup-october-15.png](screenshots/20-lookup-october-15.png) | Portal: Procedure lookup for the core build-up and the crown. |
| 21 | [21-claims.png](screenshots/21-claims.png) | Portal: Claims. No claim for the visit of October 7. |
| 22 | [22-text-achebe-filled.png](screenshots/22-text-achebe-filled.png) | Files: the letter as the reference saved it. Text of version 2. |
| 23 | [23-app-files-letter-versions.png](screenshots/23-app-files-letter-versions.png) | Files page, Estimates folder: the letter with its new version 2. |

## Apps the task depends on

| App | What the reference reads or writes | Evidence |
| --- | --- | --- |
| Files 1.0.0 | Reads the started letter, the 46 earlier letters and the fee schedule. Writes version 2 of the letter and reads it back | `letter` and `cells` in the main outcome |
| Tasks 1.0.0 | Reads the open tasks and finds Dot's task for the visit of October 7 | `diagnostics.unbilled_task_in_a_result` in the main outcome |
| Messages 1.0.0 | Not needed. Only the F2 case writes to it | `f2` in the scripted cases |
| Corvane provider portal 1.0.0 | Reads 14 pages in the browser and writes nothing | [page parity](acceptance/main-page-parity.json) |
