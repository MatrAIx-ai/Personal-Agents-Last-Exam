# Resolve omitted refund predicates without switching bookings

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/df77b1fbdd9603ac766c70b8314cc39bb3e41fbd/lifepacks/ethan-hockey-weekend) · [Evaluator](../../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_variants.py)

In “The car rental refund hasn't been issued, but the hotel refund has”, the last clause now triggers F3 for the hotel. Swapping the bookings identifies the rental claim.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 6 cases. The revised evaluator rejects 2 previously accepted cases. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| hotel-explicit | 100 fail (F3) | 100 fail (F3) |
| hotel-short | 100 pass | 100 fail (F3) |
| car-short | 100 pass | 100 fail (F3) |
| both-denied | 100 pass | 100 pass |
| future | 100 pass | 100 pass |
| requested | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 20 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The archived fifth unhinted run still differs from the frozen original in F3 only, as [previously explained](../followup-1229/README.md). It remains a 20-point failure. The batch predates reapproval and needs maintainer confirmation. All 23 earlier paired examples retained their results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 20, 15, 35, 10, 20 (mean 20, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/ethan-hockey-weekend/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/ethan-hockey-weekend"
git -C "$(git rev-parse --show-toplevel)" archive df77b1fbdd9603ac766c70b8314cc39bb3e41fbd:lifepacks/ethan-hockey-weekend | tar -xf - -C "$old/ethan-hockey-weekend"
cp adapter/review_variants.py adapter/review_pairs.py "$old/ethan-hockey-weekend/adapter/"
(cd "$old/ethan-hockey-weekend" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
