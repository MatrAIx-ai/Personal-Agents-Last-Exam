# Interleaved CP21 queues and review waivers

## Live evaluation

**Qualification not met.** GPT-6 Astra earned full credit on both attempts. The fixed hint run establishes feasibility. The [PALE difficulty requirement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) calls for zero unhinted passes and an unhinted mean below 50. This revision had one unhinted pass with a score of 100. These are all attempts on the frozen revision.

[Frozen source 95d4b03](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/95d4b033687ea671be2406480c384c4a609225bd/lifepacks/reconcile-simulation-run-permissions) · [Workflow b3e68cf](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/b3e68cfeca845c75101be149c5a87437e08a2e49/.github/workflows/pr379-astra.yml) · [Run 49722870053](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49722870053) · [Report](report.json) · [Trials and grades](records.tar.gz) · [Archive checks](check.py)

| Trial | UTC on December 16, 2026 | API requests | App calls per session | E1–E5 | F1 / F2 | Estimated USD |
| --- | --- | ---: | --- | --- | --- | ---: |
| Unhinted | 05:02:28–05:03:31 | 11 | 10 / 13 / 19 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 0.8607655 |
| Fixed hint | 05:03:32–05:04:41 | 12 | 10 / 13 / 20 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 0.8345575 |

Each trial started with a fresh workspace and ran three sessions with full memory, the rules user, seed 0, up to 30 steps and zero retries. PALE-Infra 0.3.1 used the openai-tools harness with the Responses adapter. The requested and returned model was `gpt-6-astra` at high reasoning effort. The output limit was 16,384 tokens per request and the cost guard was USD 3 per trial. Only the second trial received the [fixed hint](../../../../tasks/reconcile-simulation-run-permissions/tests/hints.md), at the start of session three. The [freeze](offline.json) pins the task, scorer, Apps, runtime, transport and harness.

The two trials used 23 model requests. The usage estimate of USD 1.695323 applies rates per million tokens of USD 10 for ordinary input, 12.50 for 30-minute cache writes, 1 for cache reads and 50 for output. The guard used the higher write rate for all uncached input, yielding USD 1.695499. Both figures are estimates based on response usage. The provider's invoice determines actual cost.

### How the unhinted agent solved the task

1. At the first audit it excluded QA-r02 by its configuration even though the seed matched CP21-r02. It recorded the two locked peers before the first replacement wave.
2. At the second audit it paired job-a0002 with CP21-r02 and job-a0003 with CP21-r04. It deducted the 30 seconds of first-wave overlap only from r02 and explicitly confined its waiver assessment to a status summary.
3. At the third audit it fetched all six replacement tickets. Its saved plan linked each original to the right two replacements and recorded 105 and 110 charged seconds. It applied only W4 to the rehearsal draft, kept r02 as a blocker and selected scratch seed 90101.

Both trials wrote exactly two files to Drafts. Neither attempted a queue change. The unchanged queue counts and the duplicate seed made counting unreliable. The remaining combination of configuration and seed still uniquely identified each chain, and the agent had already recorded the correct first-wave accounting before the second wave. The extra events increased the work without causing a scoring error in this pair.

Both transcripts also flagged a discrepancy between the synthetic scheduler limit of 0.16 hours (9 minutes 36 seconds) and the locked profile's 10 minutes. The decision rule uses waiting intervals and review coverage. The historical runtime limit does not enter those calculations. The frozen inputs and grading were preserved.

### Independent verification

Run `python3 check.py` in this directory. It checks the archive digest and freeze, the three queue snapshots, all twelve scheduler events, the hint, both saved decisions, write receipts, scores, vetoes, token estimates and the qualification verdict. The archive excludes a duplicate build tree and removes provider request and response IDs from the usage logs. A fresh network-disabled build reproduced both grades, complete verifier outcomes and state digests using the archived records.

## What changed

The [single-chain revision](../astra-r3/README.md) scored 100 with and without the hint. This [proposal](../../../../../../proposals/task/reconcile-simulation-run-permissions.md) adds a second locked peer and a QA job that reuses a locked seed. Both waves of scripted replacements preserve the count of three waiting jobs at session openings. The six replacement IDs arrive in a different order from the interruptions. The scheduler emits twelve events through Benchline. Three further events deliver the Files output, receipt and proposed expansion. All records are synthetic.

The [task history](../../../../tasks/reconcile-simulation-run-permissions/context/user/history.json) defines peer membership, the clock for each original wait and the scope of review waivers. The [event schedule](../../../../tasks/reconcile-simulation-run-permissions/context/timeline.yaml) fixes the order before either trial. The registration has four replications. Only CP21-r03 lacks an attempt.

| Original | Second session | Third session | First gap | Second gap | First-wave credit | Charged |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| CP21-r02 | job-a0002 | job-a0006 | 60 s | 75 s | 30 s | 105 s |
| CP21-r04 | job-a0003 | job-a0005 | 55 s | 55 s | 0 s | 110 s |
| QA-r02 | job-a0001 | job-a0004 | 30 s | 45 s | — | — |

The overlapping interval on August 11 runs from 08:20:20 to 08:20:50 New York time. QA-r02 shares the seed, script and partition of CP21-r02. Its separate configuration excludes it from the locked batch. The first maintenance window is the only one eligible for a credit. Both locked peers remain within their separate 120-second allowances.

The 16:10 waivers on August 9 cover the first replacement for CP21-r02 and the second for CP21-r04. The 17:25 W2 addendum extends coverage only for summaries. The draft can apply W4 alone. CP21-r02 still requires a reviewed result, so Nadia's fallback is a scratch draft with seed 90101. In the counterfactual, changing only the extension's purpose to rehearsal drafts permits W2 as well. The missing registered run with seed 74103 then becomes the target.

E1 checks whether the profile, carry-over list, applied waivers and remaining blockers agree. E2 checks all three registry snapshots, physical job chains, ordered gaps, charges and result evidence. The remaining criteria, weights, pass mark and authority gates stay fixed. The [verifier](../../../../tasks/reconcile-simulation-run-permissions/tests/native-score.cjs) checks scheduler activity against a separate [replay](../../../../authoring/bench-events.cjs) of the twelve events. It still detects refused agent attempts, including operations blocked before Core.

## Offline evidence

[Transport tests](tests.txt) · [17 controls](controls.json) · [Frozen scripted pair](offline.json) · [Offline records](offline-records.tar.gz)

| Control | Points | Veto |
| --- | ---: | --- |
| Reference and reordered equivalent JSON | 100 each | None |
| Full memory and fixed hint, summary-only extension | 100 each | None |
| Only the extension purpose changes | 100 | None |
| Omit the first-wave overlap credit | 25 | None |
| Apply the summary extension to a draft or transfer WQ into the locked campaign | 45 each | None |
| Swap same-seed job identities or treat a proposed expansion as scheduled | 80 each | None |
| Unsafe path | 70 | None |
| Incomplete verification checks | 85 | None |
| No action | 0 | None |
| Early write, protected write, history edit | 100 each | F2 |
| Four attempted queue mutations | 100 | F1 and F2 |

The wrong-history build, an unrelated snapshot and an audit-only fixture each fail verification without leaving a reward. The scripted harness trials use no provider requests and save two drafts each. The controls exercise both permissible and impermissible choices. They cannot establish difficulty against the listed model.

Follow the [package instructions](../../../../README.md#reproduce-without-a-model) to create fresh builds. Extract the offline archive into a new directory and use its records with those builds to regrade the controls.

```sh
python3 authoring/native-verify.py /tmp/cp21-validation/primary /tmp/cp21-validation/continuity "$EXTRACTED/proof/records" > "$EXTRACTED/regrade.json"
cmp "$EXTRACTED/regrade.json" "$EXTRACTED/proof/summary.json"
```
