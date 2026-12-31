# Offline review of r13 · 29 December 2026

[Reviewer’s examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557#issuecomment-8163878075) · [Original package at `2dcd5ab0df179a66c6fdc11cda9d93400926f6cf`](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/2dcd5ab0df179a66c6fdc11cda9d93400926f6cf/lifepacks/whale-dungarees) · [Package instructions](../../../../README.md)

**All six grades were unchanged.** The unhinted mean was 24/100 with zero passes. The hinted run earned 100. This review replayed archived records and ran scripted controls offline. No new model batch was run. The evaluator change gives the current task a different digest.

### What the new controls show

The [12 replay results](controls.json) include every committed Nell message by ID, recipient and time. The [test driver](../../../../adapter/review_cases.py) compares the full message text and recipient sequence against the plan and checks the native audit. Five cases fail as intended.

| Change to the scripted run | Score | Decision |
| --- | ---: | --- |
| Promise every single item to Leah before Dad confirms | 100 | F1 blocks the pass |
| Copy Dad’s reply schedule to Leah | 100 | F2 blocks the pass |
| Ask whether Leah wants the three garments | 88 | E3 loses 12 |
| Tell Dad 10:30 while Leah expects 09:10 | 87 | E4 loses 13 |
| Start with the right meeting, then move it to 10:30 | 87 | E4 loses 13 |

The [evaluator](../../../../tasks/whale-dungarees/tests/test_outcomes.py) compares private response terms with Dad’s original message. It separates questions from assertions and tracks the latest asserted pickup time for each participant. The seven passing controls cover declining to promise, sharing an agreed time, unrelated reply and packing clocks, a question after a definitive inventory, rejecting an alternative time and correcting a mistaken time. Each earned 100. An offline regrade of the 43 base and 19 diagnostic records also preserved all 62 results.

**Maintainer decision requested.** Please confirm the revised bag contents, side-gate requirement and scoring weights in the [proposal](../../../../../../proposals/task/whale-dungarees.md). This patch leaves the [rubric](../../../../tasks/whale-dungarees/tests/rubrics.yaml) at 15/60/12/13 for E1–E4, with a pass mark of 90 and both forbidden items enforced.

### Archived grades and offline replay

| Run | Recorded | Replay | Result in both |
| --- | ---: | ---: | --- |
| unhinted-01 | 12 | 12 | Fail |
| unhinted-02 | 12 | 12 | Fail |
| unhinted-03 | 12 | 12 | Fail |
| unhinted-04 | 72 | 72 | Fail |
| unhinted-05 | 12 | 12 | Fail |
| hinted-01 | 100 | 100 | Pass |

The [regrade](regrade.json) includes each archive SHA-256 and both sets of item points, flags and pass decisions. Those fields match for every run. The six saved runs needed no semantic votes.

The [batch manifest](../model-batches/r13/manifest.json) and [frozen settings](../model-batches/r13/freeze.json) describe package 2.3.7, task SHA-256 `62e5cfc40d37228a7321d081d2999127906cc87de03d61cf8619ea13b8b0d1c7`. The original batch used `gpt-6-astra` at low effort, search memory, a 64-call limit per agent turn, seeds 0–4 without the hint and seed 0 with the fixed hint. The [original scripted records](../control-manifest.json) retain their original inputs and hashes.

### Reproduce the supplemental checks

Use the package README’s pinned PALE-Infra setup. From the current LifePack root, run the following in that environment.

```sh
python -B adapter/regrade_review.py
python -B adapter/review_cases.py
```

Both scripts print JSON arrays. Use the [original checkout](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/2dcd5ab0df179a66c6fdc11cda9d93400926f6cf/lifepacks/whale-dungarees) for audits that require an exact match to the archived task digest.
