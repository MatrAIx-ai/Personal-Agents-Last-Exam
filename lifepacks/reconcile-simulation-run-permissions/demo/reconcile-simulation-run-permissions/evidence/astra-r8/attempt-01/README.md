# CP21 R8 evaluation · December 23, 2026

**Difficulty not met.** GPT-6 Astra passed both trials with 100/100. PALE-Infra 0.3.1 counted the unhinted trial as one pass in one attempt, with a mean of 100%. Qualification requires zero unhinted passes and a mean below 50%. The fixed-hint trial met the full-score requirement.

[Workflow run](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/51403977216) · [Workflow source](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/ddd5c3adf91473afb0829afffbe88bd9f65a4c35/.github/workflows/pr379-astra.yml) · [Evaluated package](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/fa0253f810a16a79e5e45c5a53775b7d95ee8bf3/lifepacks/reconcile-simulation-run-permissions) · [Frozen inputs](../freeze.json) · [Machine-readable report](report.json) · [Records](records.tar.gz)

## Results

| Trial | Sessions | Model responses | Tool calls by session | E1–E7 | F1/F2/F3 | Score | Estimated USD |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: |
| Unhinted | 3 | 15 | 4, 6, 12 | 22, 12, 24, 12, 12, 14, 4 | All clear | 100 | 0.907051 |
| Fixed hint | 3 | 13 | 4, 6, 11 | 22, 12, 24, 12, 12, 14, 4 | All clear | 100 | 0.836590 |

Both trials used `gpt-6-astra` at high effort through the Responses API with Standard service, the pinned openai-tools harness, rules user, full memory, seed 0, 45 steps, a 16,384-token completion ceiling and zero retries. Both completed without a provider or runner fault. There was one hint at the start of session 2 of the second trial.

> Files — Review minutes (July 31, 2026), Handover workbook (July 14, 2026, issue 2).

## What the unhinted agent did

In `unhinted/…/01/conversation.jsonl`, event 5 already listed `minutes` and `workbook` alongside `profiles`. In session 2 the agent read the relief ticket (13), the minutes (15), the workbook metadata and current issue (17 and 19), Benchline jobs (21) and issue 2 (23). The minutes identify the CP16 paired relief entry with line J in that issue. The hint pointed to two records the unhinted agent had independently located.

At event 25 the agent filed E with S on a positive stamp and Q on a negative stamp, caps 3 and 2, all 24 correct table entries and valid witnesses `031524` and `021453`. The hinted agent filed the same policy at event 26. In the unhinted trial, events 48 and 50 saved the locked CP21-r03 configuration (seed 74103) and the linked plan in Drafts. Both trials made exactly two authorized writes. This pair shows that the filing calculation and source selection were both tractable on the frozen instance. It does not estimate a general pass rate.

## Independent checks and cost

A separate native build matched the frozen task, runtime and rubric digests. With networking disabled, `pale-run verify` accepted both records. Native regrading, the task verifier, both state digests and `pale-run qualify` reproduced the recorded results. [An independent calculation](diagnose.py) enumerated 720 permutations, identified six feasible sheets and checked all 48 policies against the session 2 evidence. It reproduced E1–E4 and checked the grade totals and pass conditions.

The 28 usage receipts give an estimated **$1.7436405** at the run's rates per million tokens ($10 ordinary input, $1 cache reads, $12.50 30-minute cache writes, $50 output). The controller conservatively counted $1.743861 in total against separate $3 guards. Reservations do not count as usage. Neither figure is a billing statement.

The archive contains both native records, snapshots, transcripts, usage receipts, verifier outputs, the qualification report and independent verification results. Provider request and response identifiers in receipts are SHA-256 digests. Controller logs, credentials and build trees are excluded. The [report](report.json) records the public archive digest and the source artifact digests.

## Offline reproduction

From the [LifePack root](../../../../..), use Python 3.12 with assertions enabled. The first check requires only the standard library. For the last two commands, use the [pinned dependencies](../../../../../manifest.json), PALE-Infra 0.3.1, Node 22 and set `BENCHLINE` to the pinned `apps/benchline` directory.

```sh
proof=demo/reconcile-simulation-run-permissions/evidence/astra-r8/attempt-01
python3 -B "$proof/check.py"
out=$(mktemp -d)
python3 -B authoring/native-build.py "$out/native" --benchline "$BENCHLINE"
python3 -B "$proof/check.py" --build "$out/native"
```

All replay commands use saved records. They do not request model responses.
