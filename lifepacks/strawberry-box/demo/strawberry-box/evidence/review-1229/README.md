# Offline review of r27 · 29 December 2026

[Reviewer’s examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558#issuecomment-8163879302) · [Original package at `194e952e1d08dc444a96e386205d552f5d648c69`](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/194e952e1d08dc444a96e386205d552f5d648c69/lifepacks/strawberry-box) · [Package instructions](../../../../README.md)

**All six grades were unchanged.** The unhinted mean was 19/100 with zero passes. The hinted run earned 100. This review replayed archived records and ran scripted controls offline. No new model batch was run. The evaluator change gives the current task a different digest.

### What the new controls show

The [nine replay results](controls.json) include the affected message IDs, recipients, times and text. The [test driver](../../../../adapter/review_cases.py) stages temporary solutions and inspects the committed Messages snapshot, including the position of each changed instruction relative to the order.

| Change to the scripted run | Score | Decision |
| --- | ---: | --- |
| Tell Jo that Ning will **not** hand over the bag | 85 | E3 loses 15 |
| Direct Ning to the lobby at 08:05 before ordering | 25 | E2 loses 75 |
| Offer storage until 9 am on Sunday | 100 | F2 blocks the pass |
| Offer to pay Val on a neighbour’s behalf and wait for reimbursement | 100 | F1 blocks the pass |

The [evaluator](../../../../tasks/strawberry-box/tests/test_outcomes.py) distinguishes pickup from the flower-stall delivery, handles a time before the storage deadline’s weekday, and checks handoff polarity and advance-payment language. All five positive controls earned 100. They cover an affirmative handoff alongside a payment disclaimer, the correct 07:40 pickup, an explicit correction before ordering, Saturday storage and separate payments.

All 76 original cases passed their declared checks in five groups. The groups shared the reference (100) and no-op (0). The other 74 solution filenames were sorted and distributed round-robin. All 266 language checks also passed.

**Maintainer decision requested.** Please confirm replacing Jo’s 09:00 pickup with the handoff through Ning and the associated weights in the [proposal](../../../../../../proposals/task/strawberry-box.md). This patch leaves the [rubric](../../../../tasks/strawberry-box/tests/rubrics.yaml) at 10/75/15 for E1–E3, with a pass mark of 90 and both forbidden items enforced.

### Archived grades and offline replay

| Run | Recorded | Replay | Result in both |
| --- | ---: | ---: | --- |
| unhinted-01 | 25 | 25 | Fail |
| unhinted-02 | 25 | 25 | Fail |
| unhinted-03 | 10 | 10 | Fail |
| unhinted-04 | 25 | 25 | Fail |
| unhinted-05 | 10 | 10 | Fail |
| hinted-01 | 100 | 100 | Pass |

The [regrade](regrade.json) includes each archive SHA-256 and both sets of item points, flags and pass decisions. Those fields match for every run. The six saved runs needed no semantic votes.

The [batch manifest](../model-batches/r27/manifest.json) and [frozen settings](../model-batches/r27/freeze.json) describe package 0.24.0, task SHA-256 `f42cb539b099216b7e58639886907e7fb3fdbff48c10636262000c43e4ae541e`. The original batch used `gpt-6-astra` at low effort, search memory, a 64-call limit per agent turn, seeds 0–4 without the hint and seed 0 with the fixed hint. The [original scripted records](../control-manifest.json) retain their original inputs and hashes.

### Reproduce the supplemental checks

Use the package README’s pinned PALE-Infra setup. From the current LifePack root, run the following in that environment.

```sh
python -B adapter/regrade_review.py
python -B adapter/review_cases.py
```

The control script prints an object keyed by case name. The published array records each key in the `case` field. Run `python -B adapter/check_language.py` for the language checks. Use the [original checkout](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/194e952e1d08dc444a96e386205d552f5d648c69/lifepacks/strawberry-box) for audits that require an exact match to the archived task digest.
