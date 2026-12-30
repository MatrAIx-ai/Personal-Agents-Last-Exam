# Acceptance checks

## Page and operation parity

`solution/portal.cjs` compares every bound value on each portal page it reads with the answer of the operation under the page, and stops at the first difference. On the main seed it reads 14 pages and checks 1,297 values: [report](main-page-parity.json). On the [first control](control-page-parity.json) it checks 1,098 values, because no visit is waiting and it skips one page, and on the [second control](control2-page-parity.json) 1,297. The reports came from `local-run.cjs <build> --agent oracle` with `PALE_REFERENCE_EVIDENCE` set to an output folder. The Harbor runs make the same comparison without writing a report.

## Portal writes

Each of the six writes is made on a portal page by a scripted case, shows in the snapshot and triggers F1: see [scripted-cases.json](../scripted-cases.json). The claim that is sent and voided was also run in the Harbor container: [outcome](../runs/t3f-f1-claim-void/outcome.json).

## Isolation

[probe-output.txt](../runs/t3f-probe/probe-output.txt) is the output of the `--probe` build run by the oracle in Harbor. All 26 checks pass and none is open. The agent's account cannot read the App state, the task's private data with the seeds, or the snapshot handed to the verifier.

## Reset

[reset-check.json](reset-check.json) compares the state that five runs of the main seed started from: the reference, doing nothing, and three pilot runs. All five started from the same data and resources in every App.

## Files limit

[files-limit.json](files-limit.json), written by [files-limit.cjs](../files-limit.cjs). The script runs the reference on each seed and then saves new versions of the letter until the App refuses one.

Files holds at most 64 stored files, counting every saved version, and 1,048,576 bytes.

| Seed | At the start | After the reference saves | Further saves accepted |
| --- | --- | --- | --- |
| main | 55 files, 61,117 bytes | 56 files, 62,305 bytes | 8 |
| control | 55 files, 61,117 bytes | 56 files, 62,237 bytes | 8 |
| control2 | 55 files, 61,119 bytes | 56 files, 62,311 bytes | 8 |

A run can save nine different versions in all. The tenth is refused with `asset_count_limit`.
