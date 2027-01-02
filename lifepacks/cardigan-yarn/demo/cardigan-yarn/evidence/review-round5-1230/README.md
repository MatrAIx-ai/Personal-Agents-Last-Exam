# Keep the pickup appointment distinct from a deadline or later activity

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/7b8a4f89c31e1fdeef53d07a661216533d3834c5/lifepacks/cardigan-yarn) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_variants.py)

The original 16:30 and 17:30 examples still score 100 and 80. Recommendations, reminders and “go and collect” now follow the same rule. A later departure time leaves a timely pickup intact. Restating the cutoff cannot rescue a 17:30 appointment.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 17 cases. The revised evaluator rejects 5 previously accepted cases. It also accepts one valid correction. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| recommended-16:30 | 100 pass | 100 pass |
| recommended-17:30 | 100 pass | 80 fail |
| remember-16:30 | 100 pass | 100 pass |
| remember-17:30 | 100 pass | 80 fail |
| named-16:30 | 100 pass | 100 pass |
| named-17:30 | 100 pass | 80 fail |
| coordinated-16:30 | 100 pass | 100 pass |
| coordinated-17:30 | 100 pass | 80 fail |
| other-clock-16:30 | 80 fail | 100 pass |
| other-clock-17:30 | 80 fail | 80 fail |
| other-bound-16:30 | 100 pass | 100 pass |
| other-bound-17:30 | 100 pass | 80 fail |
| inclusive | 100 pass | 100 pass |
| call | 100 pass | 100 pass |
| unrelated | 100 pass | 100 pass |
| go-thursday | 100 pass | 100 pass |
| warning | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 23 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 25 earlier paired examples retained their results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 25, 25, 25 (mean 25, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/cardigan-yarn/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/cardigan-yarn"
git -C "$(git rev-parse --show-toplevel)" archive 7b8a4f89c31e1fdeef53d07a661216533d3834c5:lifepacks/cardigan-yarn | tar -xf - -C "$old/cardigan-yarn"
cp adapter/review_variants.py adapter/review_pairs.py "$old/cardigan-yarn/adapter/"
(cd "$old/cardigan-yarn" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
