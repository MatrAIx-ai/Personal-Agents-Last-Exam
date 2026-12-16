# Interleaved CP21 queues and review waivers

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
