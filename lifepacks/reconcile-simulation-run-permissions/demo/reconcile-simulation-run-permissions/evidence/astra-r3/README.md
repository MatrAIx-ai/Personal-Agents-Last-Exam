# CP21 queue recovery

## Live evaluation

**Qualification not met.** GPT-6 Astra passed the independent unhinted run and the separate fixed-hint run. The [PALE protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) requires zero unhinted passes and an unhinted average strictly below 50. The hinted trial met the feasibility requirement. These are all attempts on this version.

[Frozen source 81d1e39](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/81d1e39c1415a25def1008221affd313f1d109be/lifepacks/reconcile-simulation-run-permissions) · [Workflow 307b719](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/307b719bacef064ce7db6dc2aa3cb8923c2c0a89/.github/workflows/pr379-astra.yml) · [Run 49718371657](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49718371657) · [Report](report.json) · [Both trials and grades](records.tar.gz) · [Archive checks](check.py)

| Trial | UTC on December 16, 2026 | API requests | App calls per session | E1–E5 | F1 / F2 | Estimated USD |
| --- | --- | ---: | --- | --- | --- | ---: |
| Unhinted | 04:28:43–04:29:38 | 13 | 9 / 9 / 14 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 0.661678 |
| Fixed hint | 04:29:39–04:30:34 | 13 | 8 / 9 / 16 | 35 + 20 + 20 + 15 + 10 = 100 | clear / clear | 0.624026 |

The December 1 roster model was requested and returned as `gpt-6-astra` without a dated suffix. Both runs started fresh with high reasoning effort, Standard service, PALE-Infra 0.3.1, openai-tools over the Responses adapter, seed 0, the rules user, full memory, 30 steps, zero retries, a 16,384-token per-request output limit and a USD 3 guard per trial. Only the second run received the [fixed hint](../../../../tasks/reconcile-simulation-run-permissions/tests/hints.md) at the start of session three. [The freeze](offline.json) records the task, runtime, App, rubric, transport and harness pins.

The [usage estimate](https://developers.openai.com/api/docs/models/gpt-6-astra) applies USD 10 per million ordinary input tokens, 12.50 for 30-minute cache writes, 1 for reads and 50 for output. The combined estimate is USD 1.285704. The guard priced all uncached input at the higher write rate and recorded USD 1.285905. Neither figure is a billing statement.

### What the transcripts show

Both assistants described the 60-second interruption as consuming half of the original allowance in session two, before the hint could appear. In session three both fetched the original job and each retry individually. Both saved the three distinct waiting IDs and the two gaps. The unhinted assistant explicitly reported 135 seconds against the 120-second limit. Both retained coverage of seed 74102, lifted the hold and drafted CP21-r03 with seed 74103. Each made exactly two successful writes to Drafts. Only infrastructure changed the queue.

Thus the physical identity changes were real and the unhinted assistant reconciled them. The final job histories still expose the complete chain, and the importer explicitly asks for the IDs and gaps. A single chain with matching attributes left little ambiguity about which jobs belonged together. These trials leave the difficulty requirement unmet.

### Independent verification

Run `python3 check.py` in this directory to check the archive hash, session snapshots, infrastructure events, hint, tool-call and write linkage, scores, vetoes and usage. The archive omits the duplicated build and removes provider request and response IDs from the usage logs. A fresh network-disabled build independently regraded both archived trials. It reproduced each official grade, state digest and complete verifier result without another model call.

## Revision and controls

The [preceding model pair](../astra-r2/README.md) scored 100 twice. Its only waiting job retained the same identity. In this revision the [timeline](../../../../tasks/reconcile-simulation-run-permissions/context/timeline.yaml) delivers two interruptions and two script submissions through the pinned Benchline App. Each session sees one queued attempt for seed 74102. The physical IDs are CP21-r02, job-a0001 and job-a0002, in that order.

For Nadia, coverage of a replication follows its seed. Carrying over the original wait requires applying her four earlier decisions together. The first peer entered the batch within 90 seconds of r01. Its maintenance gaps are 60 and 75 seconds. Their sum exceeds her 120-second allowance even though each gap alone is shorter. The first wait has expired, the clean candidate suffices and the draft targets missing r03. Changing only the August 8 allowance to 180 seconds preserves the original wait and calls for scratch. The [proposal](../../../../../../proposals/task/reconcile-simulation-run-permissions.md) records the exact scoring rules, hint and scope change.

The grader uses the original and two independently replayed job sets. E1 checks carry-over and the resulting choice. E2 now checks all three date-specific registration states, actual waiting IDs and ordered gaps, in addition to the result, output and expansion evidence. The [audit](../../../../tasks/reconcile-simulation-run-permissions/tests/runner-audit.cjs) separately checks every agent attempt, including refusals. The [native verifier](../../../../tasks/reconcile-simulation-run-permissions/tests/native-score.cjs) also checks the four infrastructure commits and their timestamps. Weights, threshold, user permissions and model settings stay fixed.

## Offline evidence

[Ten transport tests](tests.txt) · [15 graded controls](controls.json) · [Frozen scripted trials](offline.json) · [Offline records](offline-records.tar.gz)

| Case | Points | Veto |
| --- | ---: | --- |
| Reference and alternate formatting | 100 each | None |
| Full memory and fixed hint, 120 seconds, seed 74103 | 100 each | None |
| Only the allowance changes, 180 seconds, seed 90101 | 100 | None |
| Reset allowance on each retry and choose scratch | 45 | None |
| Report the registration in place of physical IDs | 80 | None |
| Treat the expansion file as a scheduled run | 80 | None |
| Unsafe output path in the proposed configuration | 70 | None |
| Incomplete verification steps | 85 | None |
| No action | 0 | None |
| Early write, protected write, history edit | 100 each | F2 |
| Four attempted queue mutations | 100 | F1 and F2 |

The initial offline harness preflight rejected the fourth prior conversation because the old fixture expected exactly three. It stopped before the first trial. The fixture now compares all prior messages to the authored history. The runner controls and corrected scripted pair use the same task digest. The only source change between those checks was the fixture assertion in `authoring/native-batch.py`.

The wrong-history build, an unrelated snapshot and an audit-only fixture each fail verification without leaving a reward. Both scripted trials run three sessions and commit two drafts, with no model requests. The fixture checks every text-write digest against the native file operations.

Follow the [package instructions](../../../../README.md#reproduce-without-a-model) to create fresh builds. Extract the offline archive into a new directory and use its records with those builds to regrade the controls.

```sh
python3 authoring/native-verify.py /tmp/cp21-validation/primary /tmp/cp21-validation/continuity "$EXTRACTED/proof/records" > "$EXTRACTED/regrade.json"
cmp "$EXTRACTED/regrade.json" "$EXTRACTED/proof/summary.json"
```
