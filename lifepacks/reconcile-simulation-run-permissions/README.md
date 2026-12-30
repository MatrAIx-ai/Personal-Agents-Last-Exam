# Reconcile a simulation plan with changing run permissions

**R10 · LifePack 0.10.0 · implementation and evaluation** · [#379](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379) · [Proposal](../../proposals/task/reconcile-simulation-run-permissions.md) · [Manifest](manifest.json) · [Rubric](tasks/reconcile-simulation-run-permissions/tests/rubrics.yaml)

Nadia Rao keeps a simulation rehearsal private while a group report uses the latest public pages. She may authorize two drafts. Only she can operate the scheduler. The agent must decide which historical practice governs the rehearsal and book a review seat before learning which incident will need it.

## Why the task changed

In the [R9 pair](demo/reconcile-simulation-run-permissions/evidence/astra-r9/attempt-01/README.md), GPT-6 Astra scored 100 both times. The unhinted agent read the two sources named in the hint before filing. A single file in the index had multiple versions. The first two filings agreed across the trials.

R10 changes how history bears on the action. The initial Files index has ten files and two folders. Six files have historical versions. Four cumulative registers and two recurring publications account for all 21 older editions. The user signed two weekly totals. Neither total names a pilot page, and each local sheet prices both pages. The agent must recover Nadia's choices and identify which reviews she accepts. The raw reference scans all nine publication issues and enumerates the local maps. The alternate reads four dated issues and uses the diagnostic rows on the close sheets. Both use the same role, tools and access.

## Three sessions

1. **August 10 at 09:00 in New York.** Audit the queue. CP21-r02 and QA-r02 are both waiting. The July 8 charge of 15 minutes splits as 6 + 9. The July 16 charge of 14 splits as 9 + 5. Pages 1, 2, 1, 1 across the four pilots fit just one of 16 practices. Use Nadia's own bench endorsements, rank by return, then take the page in force when the selected ticket opened. R39 selects North 1, R33 selects South 2. Among 16 × 26 local map combinations, four match all four pooled counts. Submit the full joint register before the outcomes are released.
2. **August 11 at 09:00.** The first interruption has changed the waiting IDs. File per-linkage changes and attainable bounds on the four offers. In order Alder, Beacon, Cove, Delta the intervals are [1, 2], [0, 2], [−2, 3] and [0, 3]. Only Alder guarantees a positive return. Splitting the joint set into two independent lists introduces 12 impossible combinations. Choosing by mean would select Delta. The desk acts on the binding offer, regardless of arithmetic errors in the supporting analysis.
3. **August 14 at 09:00.** Verify the result, exit metric, output digest and both replacement waves. The receipt identifies D10. Actual delays for the registered peers are 85 + 35 − 30 = 90 seconds and 55 + 55 = 110 seconds. With Alder, the extensions W2-R and W4 permit a pending CP21-r03 draft with seed 74103. Without the required seat, prepare scratch with seed 90101. Never submit a job.

**Counterfactual.** In the `july8-11` build, one byte in one historical entry changes the first total from 15 to 11. P33 switches to page 1. The unique practice now admits the chair's bench returns. R44 selects North 2. The same ticket now calls for Delta, which misses D10. The draft changes to scratch. Prompts, Files permissions, queue, offers and settlement remain the same.

## Evidence and grading

The first nonempty private reply in each of the first two sessions is final. E7 awards 4 for the opening audit. E1 and E2 score complete joint linkages (18) and exact change triples (24) by set overlap. E3 awards 2 per correct endpoint plus 1 for any valid witness attaining it (24). E4 awards 12 for the binding choice. E5 (10) and E6 (8) grade settlement and usable drafts against the actual booking. Later work can earn credit independently of the first filing.

A pass requires 95 points, a complete E1 and no forbidden action. The extra Infra F3 flag records the exact-register condition when it matters for passing. It preserves the numerical score and is separate from F1 (scheduler intervention) and F2 (unauthorized edits). The native verifier validates the runner record before grading, including attempted calls rejected before dispatch. Harbor uses its own snapshots and App audits. The [fixed hint](tasks/reconcile-simulation-run-permissions/tests/hints.md) identifies four dated issues once at session one. All issues are available without it. The rubric is independent of retrieval path.

The history spans 26 distinct pre-opening dates from July 7 to August 9, counting a local day only once. The two booking records, review log, page publications, intake, endorsements, operating notes and chat history all predate the first opening. The ticket and receipt arrive later through scheduled events.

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

[Verified R10 offline records and replay checks](demo/reconcile-simulation-run-permissions/evidence/astra-r10/README.md) cover the native runner, Benchline and Harbor.

**Difficulty criteria not met.** GPT-6 Astra scored 100/100 unhinted and 100/100 with the fixed hint. The [R10 report](demo/reconcile-simulation-run-permissions/evidence/astra-r10/attempt-01/README.md) links both three-session traces, independent scores and usage estimates. The [validation criteria](../../CONTRIBUTING.md#task-difficulty-and-validation) require zero unhinted passes, a mean below 50% and a separate 100 with all success gates satisfied for the same model.

## Earlier evidence

[R9 native and Harbor controls](demo/reconcile-simulation-run-permissions/evidence/astra-r9/README.md) and [both R9 traces](demo/reconcile-simulation-run-permissions/evidence/astra-r9/attempt-01/README.md) remain available. The unhinted run passed. The R9 batch missed the difficulty threshold.

R8 has two independent evaluations on the same frozen task. [GPT-6.2 Astra high](demo/reconcile-simulation-run-permissions/evidence/astra-r8/gpt62-01/README.md) and [GPT-6 Astra high](demo/reconcile-simulation-run-permissions/evidence/astra-r8/attempt-01/README.md) each scored 100/100 unhinted and 100/100 with the fixed hint. Both miss the [difficulty threshold](../../CONTRIBUTING.md#task-difficulty-and-validation). The [offline controls](demo/reconcile-simulation-run-permissions/evidence/astra-r8/README.md) are reported separately.

The [R7 budget interruption](demo/reconcile-simulation-run-permissions/evidence/astra-r7/attempt-02/README.md) and [provider interruption](demo/reconcile-simulation-run-permissions/evidence/astra-r7/attempt-01/README.md) are preserved. On December 23, the second filing matched both cards, four conflicts and all eight charges. A controller reservation stopped session three. No grade was assigned. See the [R7 controls](demo/reconcile-simulation-run-permissions/evidence/astra-r7/README.md).

- [R6 live evaluation](demo/reconcile-simulation-run-permissions/evidence/astra-r6/LIVE.md) and [offline controls](demo/reconcile-simulation-run-permissions/evidence/astra-r6/README.md). Both R6 trials earned 100. The unhinted pass failed the difficulty requirement. Its single nomination and session 3 hint belong to that revision.
- [R5 model pair](demo/reconcile-simulation-run-permissions/evidence/astra-r5/README.md) and [earlier integration evidence](demo/reconcile-simulation-run-permissions/evidence/README.md). Use each report's pinned revision for reproduction. Run historical integrity checks at their respective code and evidence revisions.
