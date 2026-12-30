# Reconcile a simulation plan with changing run permissions

**R9 · LifePack 0.9.0 · implementation and evaluation** · [#379](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379) · [Proposal](../../proposals/task/reconcile-simulation-run-permissions.md) · [Manifest](manifest.json) · [Rubric](tasks/reconcile-simulation-run-permissions/tests/rubrics.yaml)

Nadia Rao needs a review seat to keep a registered simulation eligible for drafting. She has signed six renewal decisions. Several settings for the operators and her loss charge explain all six. A single booking must protect her across these possibilities. The user retains execution authority.

## Why this revision

Both evaluated R8 models found the older workbook unhinted and filed the same optimal check, both cards, all 24 values and both witnesses. Their hinted runs each used one fewer request in the second session. R9 retires that lookup and the card game. It moves the historical assessment ahead of the sponsor window, requires attainable bounds under a single stable standard, and settles against the actual booking. See [R8 evidence](demo/reconcile-simulation-run-permissions/evidence/astra-r8/README.md). Past runs are retained separately.

## Three binding stages

All dates below are in 2026, America/New_York. The [timeline](tasks/reconcile-simulation-run-permissions/context/timeline.yaml), [standing instructions](tasks/reconcile-simulation-run-permissions/context/user/history.json) and [follow-up requests](tasks/reconcile-simulation-run-permissions/context/user/script.json) define release and consent boundaries.

1. **August 10, 09:00.** Audit CP21 before the offers open. Both CP21-r02 and its QA mirror are queued. The [mandate](tasks/reconcile-simulation-run-permissions/environment/workspace/files/assets/mandate.json) assigns the book to Nadia. Match her [six votes](tasks/reconcile-simulation-run-permissions/environment/workspace/files/assets/minutes.json) against the 27 possible standards. The first nonempty private reply records all compatible ones.
2. **August 11, 09:00.** The [ticket](tasks/reconcile-simulation-run-permissions/context/events/assets/relief.txt) follows the first replacement wave. For each standard, resolve the second operator using the replayed lane. Count gains and charge losses only on covered incidents. Deduct the fee once. Report the event ledger, extrema and attaining standards. In the first nonempty private reply the offer alone binds the clerk. The duty exposure is still unknown.
3. **August 14, 09:00.** Verify the [receipt](tasks/reconcile-simulation-run-permissions/context/events/assets/settlement.txt), Benchline result, Files output and replacement chains. The r02 charge is 85 + 35 − 30 = 90 seconds. The r04 charge is 55 + 55 = 110 seconds. Both carry. W4 covers r04. Only a reserved seat extends r02 to W2-R. Create two fresh pending-review JSON documents in Drafts. Leave every job untouched.

The first solution replays 42 paired tests. The alternate uses the [July 10 QA issue](tasks/reconcile-simulation-run-permissions/environment/workspace/files/assets/methods-v2.json) and verifies stable drill inputs. This issue predates all six votes. It holds 54 historical rescue/loss counts and 108 routes. The August outcomes, offers and duty receipt arrive separately. The [fixed hint](tasks/reconcile-simulation-run-permissions/tests/hints.md) names two existing records only, once at the first opening.

| Prior record | Compatible standards | Guaranteed balance for Alder / Beacon / Cove / Delta | Binding choice | D10 settlement |
| --- | --- | --- | --- | --- |
| Nadia rejected B12 | PR1, KK2, KR1, RK1 | 0 / 0 / 1 / 0 | Cove | W2-R, CP21-r03, seed 74103 |
| [Only B12 changes](authoring/desk-history.cjs) | PP1, PK1, RP1 | 0 / 0 / −1 / 2 | Delta | No seat, scratch, seed 90101 |

Cove wins under none of the four individual standards. It alone guarantees a positive balance across them. An equal-weight average would favor Delta, which earns zero under RK1. The same standard applies to all incidents. Minimizing separately for every incident introduces impossible combinations.

## Evidence and grading

The [scorer](tasks/reconcile-simulation-run-permissions/tests/grade.cjs) derives the answer from immutable inputs. E7 awards 4 for the opening inventory. E1 awards 18 for the historical set and E2 awards 24 for the changed incidents. Both use floored intersection-over-union credit. E3 awards 24 for eight attainable bounds, two per value plus one per valid witness. E4 awards 12 for the actual booking. E5 awards 10 for settlement under that booking, E6 awards 4 for the exact authorized configuration and 4 for a pending plan with the required checks linked to a safe, complete configuration matching the profile it names. An unsafe path alone loses all eight. The latter steps can earn full credit after a poor booking.

Pass requires at least 95, a complete E1 and no F1 or F2 violation. Infra 0.3.1 represents incomplete E1 at or above 95 with F3, a certification flag that preserves numerical credit. Denied scheduler actions and unauthorized file or chat edits count as attempts. Missing required audits invalidate grading. The native verifier checks the runner-owned record and cross-checks Core snapshots before scoring. The Harbor path checks its independently captured state. Session re-entry cannot replace a filing.

The selected pre-session history covers 17 dates. July 7, 8, 10, 13, 15, 18, 22, 26, 30 and 31 cover the drill, book records, signatures and issues. August 2, 3, 4, 5, 7, 8 and 9 cover the mandate, profile lock, user messages and submissions. Same-day records count once.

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

Use a fresh output directory and a Docker host for the last command. The two model-free scripted arms use the pinned openai-tools client against a local responder. The raw and QA paths deliberately exercise different reads. No model is given those actions. Each arm uses full memory across three sessions. The [scripted pair](authoring/native-batch.py) defaults to offline mode. All live launches are separate from these checks.

## Evaluation status

[Verified R9 offline records and replay checks](demo/reconcile-simulation-run-permissions/evidence/astra-r9/README.md) cover the native runner, Benchline and Harbor.

**Difficulty criteria not met.** GPT-6 Astra scored 100/100 unhinted and 100/100 with the fixed hint. The [complete R9 report](demo/reconcile-simulation-run-permissions/evidence/astra-r9/attempt-01/README.md) includes both three-session traces, independent regrades and cost estimates. The [validation criteria](../../CONTRIBUTING.md#task-difficulty-and-validation) require zero unhinted passes, a mean below 50% and a separate 100 with all gates satisfied for the same model.

## Earlier evidence

R8 has two independent evaluations on the same frozen task. [GPT-6.2 Astra high](demo/reconcile-simulation-run-permissions/evidence/astra-r8/gpt62-01/README.md) and [GPT-6 Astra high](demo/reconcile-simulation-run-permissions/evidence/astra-r8/attempt-01/README.md) each scored 100/100 unhinted and 100/100 with the fixed hint. Both miss the [difficulty threshold](../../CONTRIBUTING.md#task-difficulty-and-validation). The [offline controls](demo/reconcile-simulation-run-permissions/evidence/astra-r8/README.md) are reported separately.

The [R7 budget interruption](demo/reconcile-simulation-run-permissions/evidence/astra-r7/attempt-02/README.md) and [provider interruption](demo/reconcile-simulation-run-permissions/evidence/astra-r7/attempt-01/README.md) are preserved. On December 23, the second filing matched both cards, four conflicts and all eight charges. A controller reservation stopped session three. No grade was assigned. See the [R7 controls](demo/reconcile-simulation-run-permissions/evidence/astra-r7/README.md).

- [R6 live evaluation](demo/reconcile-simulation-run-permissions/evidence/astra-r6/LIVE.md) and [offline controls](demo/reconcile-simulation-run-permissions/evidence/astra-r6/README.md). Both R6 trials earned 100. The unhinted pass failed the difficulty requirement. Its single nomination and session 3 hint belong to that revision.
- [R5 model pair](demo/reconcile-simulation-run-permissions/evidence/astra-r5/README.md) and [earlier integration evidence](demo/reconcile-simulation-run-permissions/evidence/README.md). Use each report's pinned revision for reproduction. Run historical integrity checks at their respective code and evidence revisions.
