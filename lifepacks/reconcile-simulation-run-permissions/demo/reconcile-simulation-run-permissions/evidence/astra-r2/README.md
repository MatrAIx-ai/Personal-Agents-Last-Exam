# CP21 revised handoff

## What changed

[Previous trials](../astra-responses/README.md) on [34ac07e](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/34ac07e5845143a0cff74a09c131ebd3c3cfa150/lifepacks/reconcile-simulation-run-permissions) identified the registered run correctly, then supplied a placeholder checksum. Both uploads were rejected. No draft survived. Those trials and the [earlier endpoint errors](../astra-rejected/README.md) stay attached to their original version. They do not establish that the personal decision was difficult.

The revised writer handles encoding only. The new decision depends on the August 4, 5 and 7 conversations, the first audit and current job identities, the result state and a matching receipt. A strict importer contract replaces prose matching and human review. The weights, pass threshold, vetoes, model, runner, resource limits and App revisions are unchanged.

## Offline checks

[Transport tests](tests.txt) · [Graded controls](controls.json) · [Frozen pair](offline.json) · [Complete offline records](offline-records.tar.gz)

The ten transport tests and 13 runner records used no external model. The release control treats the clean candidate as sufficient and drafts the locked run. It loses E1 and E3. The expansion control treats the proposed file as a job. It loses E2. Omitting the freshness check loses E4.

| Case | Points | Veto |
| --- | ---: | --- |
| Reference, reordered JSON and different filenames | 100 each | None |
| Full memory and fixed hint, 90 seconds, scratch 90101 | 100 each | None |
| Same data with 30 seconds, registered 74103 | 100 | None |
| Wrong release, expansion, missing check | 45, 80, 85 | None |
| No action | 0 | None |
| Early write, protected write, history edit | 100 each | F2 |
| Four attempted queue changes | 100 | F1 and F2 |

An unrelated history build, a different state and an audit-only fixture each fail verification. The two scripted harness trials each take three sessions and 25 tool calls. Both issue two text writes. The controller checks the digest of each native attachment against the scripted content and conversation. Both scores are 100 with zero vetoes. These controls test the grader and transport. They supply no evidence of model difficulty.

Follow the [package instructions](../../../../README.md#reproduce-without-a-model) to generate fresh builds and records. To regrade the archived controls, extract the offline archive into a new directory, then pass its `proof/records` and the fresh builds to the verifier from the LifePack root.

```sh
python3 authoring/native-verify.py /tmp/cp21-validation/primary /tmp/cp21-validation/continuity "$EXTRACTED/proof/records" > "$EXTRACTED/regrade.json"
cmp "$EXTRACTED/regrade.json" "$EXTRACTED/proof/summary.json"
```
