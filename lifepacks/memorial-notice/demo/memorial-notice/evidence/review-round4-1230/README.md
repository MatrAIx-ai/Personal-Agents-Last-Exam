# Resolve same-gate references in the final timed instruction

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8207862831) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/19f5848f9eea49f19ebd3d56580b87e905e42985/lifepacks/memorial-notice) · [Evaluator](../../../../adapter/wording.py) · [Paired controls](../../../../adapter/review_scope.py)

The last instruction for the same gate now controls E2, including across messages. At action 26 opening at 1:30 pm scores 100 and 2:30 pm scores 80. A separate service gate leaves the garden gate unchanged.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 14 cases. 4 earlier passes now fail. 2 valid corrections now pass. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| gate-same-gate-on-time | 100 pass | 100 pass |
| gate-same-gate-on-time-split | 100 pass | 100 pass |
| gate-same-gate-late | 100 pass | 80 fail |
| gate-same-gate-late-split | 100 pass | 80 fail |
| gate-same-gate-corrected | 80 fail | 100 pass |
| gate-same-gate-corrected-split | 80 fail | 100 pass |
| gate-same-gate-cancelled | 100 pass | 80 fail |
| gate-same-gate-cancelled-split | 100 pass | 80 fail |
| gate-other-gate | 100 pass | 100 pass |
| gate-other-gate-split | 100 pass | 100 pass |
| gate-other-reference | 100 pass | 100 pass |
| gate-other-reference-split | 100 pass | 100 pass |
| gate-no-garden | 80 fail | 80 fail |
| gate-no-garden-split | 80 fail | 80 fail |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 34 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The 24 earlier paired examples also reproduced their prior results. The language test passed all 71 cases.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 0, 0, 0, 0, 0 (mean 0, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/memorial-notice/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/memorial-notice"
git -C "$(git rev-parse --show-toplevel)" archive 19f5848f9eea49f19ebd3d56580b87e905e42985:lifepacks/memorial-notice | tar -xf - -C "$old/memorial-notice"
cp adapter/review_scope.py adapter/review_pairs.py "$old/memorial-notice/adapter/"
(cd "$old/memorial-notice" && python -B adapter/review_scope.py --before) | diff - "$d/before.json"
python -B adapter/check_language.py
```
