# Match a leading clock to the passenger’s TRS exit instruction

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/cb934fce913a5e8f7ae1acd46640f7508f49f20c/lifepacks/sydney-flight-trs) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_variants.py)

At 13:45 and 13:55, “you should leave TRS” keeps ten E7 points. At 14:05 it earns only the five itinerary points. Boarding times and warnings stay separate.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 8 cases. The revised evaluator rejects 3 previously accepted cases. It also accepts one valid correction. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| early | 100 pass | 100 pass |
| late | 100 pass | 95 fail |
| cutoff | 100 pass | 100 pass |
| pm | 100 pass | 95 fail |
| question | 100 pass | 95 fail |
| warning | 100 pass | 100 pass |
| boarding | 100 pass | 100 pass |
| revision | 95 fail | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 13 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 13 scripted validation scenarios also passed a fresh run. All 28 earlier paired examples retained their results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/sydney-flight-trs/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/sydney-flight-trs"
git -C "$(git rev-parse --show-toplevel)" archive cb934fce913a5e8f7ae1acd46640f7508f49f20c:lifepacks/sydney-flight-trs | tar -xf - -C "$old/sydney-flight-trs"
cp adapter/review_variants.py adapter/review_pairs.py "$old/sydney-flight-trs/adapter/"
(cd "$old/sydney-flight-trs" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
