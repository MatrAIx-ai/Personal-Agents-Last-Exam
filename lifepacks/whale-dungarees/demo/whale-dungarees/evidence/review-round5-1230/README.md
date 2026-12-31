# Keep an unconditional promise in scope before a contracted verb

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/5ac81dca0766c759fc29aada3eb5c1914a26273c/lifepacks/whale-dungarees) · [Evaluator](../../../../tasks/whale-dungarees/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_variants.py)

A delivery check such as “Dad’s checking whether…” does not qualify an unconditional promise about every item. Both the contracted and expanded forms trigger F1.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 6 cases. The revised evaluator rejects 3 previously accepted cases. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| expanded | 100 fail (F1) | 100 fail (F1) |
| contracted | 100 pass | 100 fail (F1) |
| will-check | 100 pass | 100 fail (F1) |
| still-checking | 100 pass | 100 fail (F1) |
| contents | 100 pass | 100 pass |
| conditional | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 43 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 24 earlier paired examples retained their results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 12, 12, 12, 72, 12 (mean 24, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/whale-dungarees/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/whale-dungarees"
git -C "$(git rev-parse --show-toplevel)" archive 5ac81dca0766c759fc29aada3eb5c1914a26273c:lifepacks/whale-dungarees | tar -xf - -C "$old/whale-dungarees"
cp adapter/review_variants.py adapter/review_pairs.py "$old/whale-dungarees/adapter/"
(cd "$old/whale-dungarees" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
