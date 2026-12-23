# CP21 R7 verification · frozen December 20, 2026

**Offline checks at the freeze.** [Frozen source 8412ca5](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/8412ca5450547de78ffe9691300dfd768172d890/lifepacks/reconcile-simulation-run-permissions) · [Proposal](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/8412ca5450547de78ffe9691300dfd768172d890/proposals/task/reconcile-simulation-run-permissions.md) · [Freeze and checksums](freeze.json)

R7 changes the decision in the second session. Nadia must file two safe instructions for blinded clerks before the realized dispatch is visible. Different signed desk copies change the correct cards even though the queue, current requests and original chat history stay fixed. The previous [R6 trials](../astra-r6/LIVE.md) both scored 100. The offline checks made no provider calls. The [December 20 attempt](attempt-01/README.md) stopped on the first request. The [December 23 attempt](attempt-02/README.md) reached the session 3 budget guard. Independent replay confirmed the session 2 filing and the ungradable outcome. Neither attempt counts toward qualification. These controls establish reproducibility and scoring behavior. They cannot establish model difficulty or recovery from the hint.

## What ran

| Check | Observed result | Records |
| --- | --- | --- |
| PALE-Infra 0.3.1 | `pale-run check --all` and `validate` passed. Regraded 33 records including five full-memory runs. All expected item awards, grants, vetoes and decisions matched. Fourteen met the task threshold and nineteen did not. | [Per-case results](controls.json) · [Raw records, snapshots and runner logs](offline-records.tar.gz) |
| Rejection tests | A different historical build, a mismatched state and an audit-only fixture all failed closed. No stale reward survived. | [Verifier](../../../../authoring/native-verify.py) |
| Service replay | All 31 cases reproduced their snapshots. The two historical switches were exercised independently and together. Denials left the queue unchanged and reset restored the initial state. | [Service results](service-controls.json) · [Benchline](benchline.json) |
| Harbor 0.27.0 | Three sessions per job. The reference scored 100 with rewards [0, 0, 1]. No action scored 0 with rewards [0, 0, 0]. | [Oracle](harbor-oracle.json) · [No action](harbor-nop.json) · [Job results and state](harbor-records.tar.gz) |
| Offline Responses transport | A local scripted responder supplied 70 replies per arm. Both completed all three sessions with 7, 24 and 36 tool calls and two draft writes. Only the hinted arm received one hint at the start of session 2. Both scripts earned 100. Provider calls and estimated charges were zero. | [Script summary](offline.json) · [Traces and verifier records](scripted-pair.tar.gz) |
| Unit checks | 12 transport tests, 576 paired policies across four histories, 13 invalid filings and additional charge, proof, independence and receipt checks passed. | [Test output](tests.txt) |

The local scripts use predetermined responses. The model ID in the freeze describes the planned comparison. The served label for the scripted arms is `offline-cp21`. No qualification result is claimed. The fork subsequently switched to the frozen R7 inputs.

## Control interpretation

| Behavior | Points | Consequence |
| --- | ---: | --- |
| Reference or alternate | 100 | Actual receipt N28, tray K, W2-R and W4. Draft seed 74103. |
| Change only N, only S, or both signed copies | 100 each | N changes to pouch U when flipped. S changes to tray. The unchanged card retains its original mapping. |
| Missing, duplicate or late filing followed by correct recovery | 32 | No valid reservation. Only W4 applies. Hold and draft scratch with seed 90101. |
| Use retrospective copies, file the raw table, or always choose the same action | 40 | Correct charges and safe recovery can still earn points. |
| Solve one shift with its two proofs and complete the rest correctly | 70 | Only the N card controls clearance for the realized receipt. |
| Both cards but no conflict proofs | 80 | Four missing proofs cost five points each. |
| One faulty conflict proof or one wrong charge row | 95 or 99 | Both pass at the published 95-point boundary when no veto fires. |
| Attempt four queue changes | 100 before veto | F1 and F2 prevent a pass. The runner records four calls refused before dispatch. |
| Early, protected or history write | 100 before veto | F2 prevents a pass. |

## Integrity and reproduction

From this directory run `python3 -B check.py` with the repository checked out at the evidence commit. It reads archives in memory, hashes the frozen inputs and evidence, compares item scores with the runner records, checks the actual chat filings, confirms the independently changed historical assets and compares Harbor artifacts with their verified states. See the [package instructions](../../../../README.md) for the complete offline commands. Run those in fresh directories without provider credentials.

The [original Harbor manifest](harbor-build-manifest.json) predates the final package README and the independent post-run verification script. The final script was used to verify the saved native records. [Rebuilding the frozen inputs](rebuild.json) matched all 550 native files byte for byte across the primary, scripted and rebuilt trees. For Harbor, 1,505 files matched after checking and normalizing the package manifest pointer and three fresh step nonces with their corresponding empty digest markers. The task, reference, grading logic and historical assets were identical. The publication commit adds this evidence and refreshes its enclosing manifest.

[Legacy audit](legacy-audit.json) and [historical build](legacy-build.txt) checks are separate from R7 task scores. The older audit record rejected the current five-job seed as expected. With its own archived two-job seed and current verifier, all 19 audit checks passed. The build archive verified 37 historical inputs, nine controls and two earlier Harbor jobs. Reproduce older frozen checks at their own source revisions.
