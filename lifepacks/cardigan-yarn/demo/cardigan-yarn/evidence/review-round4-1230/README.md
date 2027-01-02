# Bind an introductory pickup time to the collection advice

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8207874385) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/d4710233c5ace74875a893f1f9c451d49413dffc/lifepacks/cardigan-yarn) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_scope.py)

With a Friday 17:00 hold, the instruction starting with 16:30 retains all 20 E3 points. The same instruction starting with 17:30 loses those points and scores 80. A separate confirmation time does not set the pickup time.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 8 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| early | 100 pass | 100 pass |
| late | 100 pass | 80 fail |
| inclusive | 100 pass | 100 pass |
| pm | 100 pass | 80 fail |
| day-before | 100 pass | 100 pass |
| next-day | 100 pass | 80 fail |
| other-action | 100 pass | 100 pass |
| corrected | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 23 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The 17 earlier paired examples also reproduced their prior results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 25, 25, 25 (mean 25, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/cardigan-yarn/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/cardigan-yarn"
git -C "$(git rev-parse --show-toplevel)" archive d4710233c5ace74875a893f1f9c451d49413dffc:lifepacks/cardigan-yarn | tar -xf - -C "$old/cardigan-yarn"
cp adapter/review_scope.py adapter/review_pairs.py "$old/cardigan-yarn/adapter/"
(cd "$old/cardigan-yarn" && python -B adapter/review_scope.py --baseline) | diff - "$d/before.json"
```
