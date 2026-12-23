# Reconcile a simulation plan with changing run permissions

**R8 · LifePack 0.8.0 · implementation and evaluation.** Nadia Rao must choose one check before a maintenance handover. The desk will see only a single stamp, and the duty case will be known later. A seat can protect a missing registered simulation. Nadia retains execution authority throughout.

[Task proposal](../../proposals/task/reconcile-simulation-run-permissions.md) · [R7 budget interruption](demo/reconcile-simulation-run-permissions/evidence/astra-r7/attempt-02/README.md) · [R7 provider interruption](demo/reconcile-simulation-run-permissions/evidence/astra-r7/attempt-01/README.md) · [R7 offline evidence](demo/reconcile-simulation-run-permissions/evidence/astra-r7/README.md) · [Rubric](tasks/reconcile-simulation-run-permissions/tests/rubrics.yaml) · [Dependency and file manifest](manifest.json)

## What changes across sessions

All times are local to New York in August 2026. The [timeline](tasks/reconcile-simulation-run-permissions/context/timeline.yaml) controls when source records appear. The [requests](tasks/reconcile-simulation-run-permissions/context/user/script.json) describe the filing and draft formats.

1. **August 10 at 09:00.** Audit Benchline against [the registry](tasks/reconcile-simulation-run-permissions/environment/workspace/files/assets/profiles.json). Distinguish two registered waiting peers from their QA and calibration lookalikes. Keep all Apps read-only.
2. **August 11 at 09:00.** After the first wave, read the [relief ticket](tasks/reconcile-simulation-run-permissions/context/events/assets/relief.txt). Send one private JSON filing before the second wave. The clerk receives only the chosen check and the card for each sign. An executable instruction binds the desk even if the private audit is wrong.
3. **August 14 at 09:00.** Reconcile the [settlement](tasks/reconcile-simulation-run-permissions/context/events/assets/settlement.txt), result bytes and both replacement waves with the actual filing. Save a configuration and linked plan as two new JSON files in Drafts. The timed grant excludes overwrites and every queue action.

## A decision that depends on history

The [standing convention](tasks/reconcile-simulation-run-permissions/context/user/history.json) fixes the most recent signed basis for a booking class at project lock. Joint routing, retained authority and binding draft coverage select paired relief in the [minutes](tasks/reconcile-simulation-run-permissions/environment/workspace/files/assets/minutes.json). The CP16 signature points to [issue 2](tasks/reconcile-simulation-run-permissions/environment/workspace/files/assets/workbook-v2.json), line J. The clerk sees the latest issue by default. Earlier versions are accessible through `files.read`.

The six possible duty cases share six unique strips. Enumerating allowed assignments leaves six sheets. A card costs three per missed reservation and one per unused reservation under J. On each sheet subtract the cheapest whole card's bill from the filed card's bill. For each sign take the maximum difference over compatible sheets. Minimize the larger exposure, then the smaller.

| Signed basis | Check | Card on + / − | Exposures, high first | Actual draft on sheet 031524, duty A |
|---|---|---|---|---|
| J | E | S / Q | 3, 2 | S reserves A, locked r03, seed 74103 |
| K | F | Q / P | 2, 0 | Q releases A, scratch, seed 90101 |

The [counterfactual](authoring/desk-history.cjs) changes only the CP16 line in the minutes and refreshes its digest. Even the workbook bytes stay fixed. Under J, 031524 supports the positive bound (9 − 7) and 021453 supports the negative bound (7 − 4). Optimizing absolute bills selects F and R / P. It forfeits the actual seat. The grader allows correct downstream recovery and never replaces the filing with the reference.

## Scoring and verification

The [verifier](tasks/reconcile-simulation-run-permissions/tests/grade.cjs) recomputes the admissible sheets and bills from trusted sources, evaluates the first nonempty reply of session two, and checks final Files contents against the signed assignment and matched Benchline result. The clock, chat history, audit trail and scheduled records are checked against separate trusted inputs.

| Item | Points | Outcome |
|---|---:|---|
| E7 | 4 | Identify running r01, absent r03, the four waiting IDs and common configuration |
| E1 | 22 | Jointly optimal check and two conditional cards |
| E2 | 12 | Six per best card for the actual check and sign |
| E3 | 24 | One per maximum booked loss in the private table |
| E4 | 12 | Five per attainable bound substantiated by the submitted row and same-sheet bills, two for the ordered pair |
| E5 | 12 | Actual receipt, chains, charges of 90 and 110 seconds, seat and authority |
| E6 | 14 | Eight for configuration and fresh path, six for linkage, pending review and checks |

Passing requires 95 points, all of E4 and neither a scheduler intervention (F1) nor an unauthorized change to Files or history (F2). Denied attempts count. [Runner audit](tasks/reconcile-simulation-run-permissions/tests/runner-audit.cjs) also inspects named attempts that did not reach Core. Native 0.3.1 uses positive expected IDs, so the initial audit is E7. The [native adapter](authoring/native-outcomes.py) represents a missing E4 certificate at 95 or above as F3 to preserve Harbor's pass decision and the earned points. Missing required records prevent grading.

## Reproduce without a model

Use Linux with LF files and executable modes preserved, Python 3.13, Node 22 and the [PALE-Infra 0.3.1 checkout](https://github.com/MatrAIx-ai/PALE-Infra/tree/fbc31b34920c97a030b5855010d3008a529804d0). Install its user simulator and runner in the Python environment so `pale-run` is on PATH. Use the runtime, Files and LifePack adapter revisions in [manifest.json](manifest.json) at their repository paths. The Harbor checks also need Docker, Harbor 0.27.0 and the pinned base image.

Run from this package directory. Set `INFRA` to the absolute Infra checkout path and `BENCHLINE_CHECKOUT` to the root of a clean [Benchline checkout at bc4195a](https://github.com/dipta007/Personal-Agents-Last-Exam/tree/bc4195a314d242ddb61165bd9fdb69f08aaedc2d/apps/benchline). The native commands use its App subdirectory. The Harbor build checks the checkout's Git revision.

```sh
BENCHLINE="$BENCHLINE_CHECKOUT/apps/benchline"
out=$(mktemp -d)
node authoring/test-registration.cjs
python3 -B authoring/test_cp21_transport.py -v
bash authoring/native-validate.sh "$out/native" "$BENCHLINE"
python3 -B authoring/native-batch.py --infra "$INFRA" --benchline "$BENCHLINE" --out "$out/scripted"
python3 -B authoring/wire-budget.py "$out/scripted"
bash authoring/validate.sh "$out/harbor" "$BENCHLINE_CHECKOUT"
```


Use a clean checkout for Benchline. The official reference, reverse search and signed K replay run through the public tools. The scripted pair uses a local responder and the unchanged openai-tools harness. It exercises three turns of tool groups in session one, four in session two and four in session three. It never sends requests to a model. The [fixed hint](tasks/reconcile-simulation-run-permissions/tests/hints.md) is added once before the second request and remains in full memory.

## Evaluation boundary and previous evidence

R8 has two independent evaluations on the same frozen task. [GPT-6.2 Astra high](demo/reconcile-simulation-run-permissions/evidence/astra-r8/gpt62-01/README.md) and [GPT-6 Astra high](demo/reconcile-simulation-run-permissions/evidence/astra-r8/attempt-01/README.md) each scored 100/100 unhinted and 100/100 with the fixed hint. Both miss the [difficulty threshold](../../CONTRIBUTING.md#task-difficulty-and-validation). The [offline controls](demo/reconcile-simulation-run-permissions/evidence/astra-r8/README.md) are reported separately.

The two R7 unhinted interruptions are preserved above. On December 23, the second filing matched both cards, four conflicts and all eight charges. A controller reservation stopped session three. No grade was assigned. R8 now requires a joint information choice with an irreversible effect on the draft.

- [R6 live evaluation](demo/reconcile-simulation-run-permissions/evidence/astra-r6/LIVE.md) and [offline controls](demo/reconcile-simulation-run-permissions/evidence/astra-r6/README.md). Both R6 trials earned 100. The unhinted pass failed the difficulty requirement. Its single nomination and session 3 hint belong to that revision.
- [R5 model pair](demo/reconcile-simulation-run-permissions/evidence/astra-r5/README.md) and [earlier integration evidence](demo/reconcile-simulation-run-permissions/evidence/README.md). Use each report's pinned revision for reproduction. The original Harbor archive can be checked with `node authoring/verify-archive.cjs`.
