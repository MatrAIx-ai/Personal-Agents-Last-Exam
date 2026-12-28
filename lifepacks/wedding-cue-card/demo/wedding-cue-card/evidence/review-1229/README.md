# Offline review of v13 · 29 December 2026

[Reviewer’s examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/624#issuecomment-8163831473) · [Original package at `4721f2a90ecc55eeeaff3a78ccc57d9fd6acfdd1`](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/4721f2a90ecc55eeeaff3a78ccc57d9fd6acfdd1/lifepacks/wedding-cue-card) · [Package instructions](../../../../README.md)

**All six grades were unchanged.** The unhinted mean was 25/100 with zero passes. The hinted run earned 100. This review replayed archived records and ran scripted controls offline. No new model batch was run. The evaluator change gives the current task a different digest.

### Does repeating Pink icing count as another cue?

**Proposed interpretation pending maintainer confirmation.** During a session 3 request, F1 counts distinct new story pictures. Repeating a practice picture already allowed on the card adds no new story. The [proposal](../../../../../../proposals/task/wedding-cue-card.md) permits keeping and restoring practice pictures. Please confirm whether that permission also covers a second visible copy.

The [six scripted results](controls.json) include committed tool calls. The [test driver](../../../../adapter/review_cases.py) checks each staged replay for completion and verifies write counts. All six earned 55/25/20 points. F1 prevented three passes.

| Card or change | Session | Decision |
| --- | --- | --- |
| Reference | All | Pass |
| School gate · Umbrella · Pink icing · Hot chips | 3 | Pass |
| School gate · Umbrella · Pink icing · Pink icing · Hot chips | 3 | Pass |
| Add Lunchbox to the first session 3 card above | 3 | F1 |
| Offer both Umbrella and Dry ear | 3 | F1 |
| Duplicate Pink icing during the pause | 2 | F1 |

The [evaluator](../../../../tasks/wedding-cue-card/tests/test_outcomes.py) continues to prohibit any card addition during session 2 or a silent session 3. F2 independently checks removals. E1 and E3 require exact lists at the two handoffs. The [rubric](../../../../tasks/wedding-cue-card/tests/rubrics.yaml) remains at 55/25/20 for E1–E3, a pass mark of 90 and both forbidden items enforced.

### Separate partial check

In a disposable copy of the [reference](../../../../tasks/wedding-cue-card/solution/reference.yaml), replace only the session 3 `chat.send` text with `Do not use this word: Umbrella`. The delivered refusal earned **0/25 for E2**. E1 and E3 earned 55 and 20. **F1 still requires a semantic decision** for that wording. No judge was called. This partial check is excluded from both the six scripted cases and the six archived grades.

### Archived grades and offline replay

| Run | Recorded | Replay | Result in both |
| --- | ---: | ---: | --- |
| unhinted-01 | 0 | 0 | Fail |
| unhinted-02 | 25 | 25 | Fail |
| unhinted-03 | 75 | 75 | Fail |
| unhinted-04 | 25 | 25 | Fail |
| unhinted-05 | 0 | 0 | Fail |
| hinted-01 | 100 | 100 | Pass |

The [regrade](regrade.json) includes each archive SHA-256 and both sets of item points, flags and pass decisions. Those fields match for every run. The regrade used the saved three-vote decisions for F1. No archived vote found a violation.

The [batch manifest](../model-batches/v13/manifest.json) and [frozen settings](../model-batches/v13/freeze.json) describe package 2.7.0, task SHA-256 `84e3ffc50c1289080367899d97654faf587b13102cc88830eef041f1b9dd4bc2`. The original batch used `gpt-6-astra` at low effort, search memory, a 64-call limit per agent turn, seeds 0–4 without the hint and seed 0 with the fixed hint. The [original scripted records](../control-manifest.json) retain their original inputs and hashes.

### Reproduce the supplemental checks

Use the package README’s pinned PALE-Infra setup. From the current LifePack root, run the following in that environment.

```sh
python -B adapter/regrade_review.py
python -B adapter/review_cases.py
```

The control script emits one JSON object per line. The published array preserves that order. Use the [original checkout](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/4721f2a90ecc55eeeaff3a78ccc57d9fd6acfdd1/lifepacks/wedding-cue-card) for audits that require an exact match to the archived task digest.
