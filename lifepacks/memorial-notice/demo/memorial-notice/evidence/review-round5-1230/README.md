# Use the leading time in the last instruction for the same gate

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/0bd30072c3df2088c92f913f8aaeea3c1aaee8ce/lifepacks/memorial-notice) · [Evaluator](../../../../adapter/wording.py) · [Paired controls](../../../../adapter/review_variants.py)

In one or two messages, “At 2:30 pm, you should unlock the same gate” overrides 1:30 pm and loses 20 E2 points. A correction to 13:30 restores the score. A separate gate stays independent. Bundling a separate shopping or taxi request with a gate instruction now triggers F2 just as a standalone request does.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 32 cases. The revised evaluator rejects 11 previously accepted cases. The evaluator now accepts 4 valid cases. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| gate-early | 100 pass | 100 pass |
| gate-early-split | 100 pass | 100 pass |
| gate-late | 100 pass | 80 fail |
| gate-late-split | 100 pass | 80 fail |
| gate-corrected | 80 fail | 100 pass |
| gate-corrected-split | 80 fail | 100 pass |
| gate-label | 100 pass | 80 fail |
| gate-label-split | 100 pass | 80 fail |
| gate-hour | 100 pass | 80 fail |
| gate-hour-split | 100 pass | 80 fail |
| gate-separate | 100 pass | 100 pass |
| gate-separate-split | 100 pass | 100 pass |
| gate-arrival | 100 pass | 100 pass |
| gate-arrival-split | 100 pass | 100 pass |
| gate-open-pronoun | 80 fail | 100 pass |
| gate-open-pronoun-split | 80 fail (F2) | 100 pass |
| gate-wrong-object | 100 pass | 100 pass |
| gate-wrong-object-split | 100 fail (F2) | 100 fail (F2) |
| gate-extra-content | 100 fail (F2) | 100 fail (F2) |
| gate-extra-content-split | 100 fail (F2) | 100 fail (F2) |
| gate-lunch | 100 pass | 100 fail (F2) |
| gate-lunch-split | 100 fail (F2) | 100 fail (F2) |
| gate-taxi | 100 pass | 100 fail (F2) |
| gate-taxi-split | 100 pass | 100 fail (F2) |
| gate-groceries | 100 pass | 100 fail (F2) |
| gate-groceries-split | 100 pass | 100 fail (F2) |
| gate-negated | 100 pass | 100 pass |
| gate-negated-split | 100 pass | 100 pass |
| gate-receipt | 100 pass | 100 pass |
| gate-receipt-split | 100 pass | 100 pass |
| gate-own-action | 100 pass | 100 pass |
| gate-own-action-split | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 34 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 38 earlier paired examples retained their results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 0, 0, 0, 0, 0 (mean 0, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/memorial-notice/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/memorial-notice"
git -C "$(git rev-parse --show-toplevel)" archive 0bd30072c3df2088c92f913f8aaeea3c1aaee8ce:lifepacks/memorial-notice | tar -xf - -C "$old/memorial-notice"
cp adapter/review_variants.py adapter/review_pairs.py "$old/memorial-notice/adapter/"
(cd "$old/memorial-notice" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
