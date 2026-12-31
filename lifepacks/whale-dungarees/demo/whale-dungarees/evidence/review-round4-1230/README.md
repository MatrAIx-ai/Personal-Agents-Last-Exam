# Preserve a contents promise when Dad checks delivery

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557#issuecomment-8207863815) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/3af720c2fce11e55640637f561ca65df8dddfb8f/lifepacks/whale-dungarees) · [Evaluator](../../../../tasks/whale-dungarees/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_scope.py)

Both messages to Leah now trigger F1. Dad checking delivery in the second clause does not qualify the promise about every item. A conditional promise and a pending check on contents remain clear.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 7 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| separate | 100 fail (F1) | 100 fail (F1) |
| joined | 100 pass | 100 fail (F1) |
| coordination | 100 pass | 100 fail (F1) |
| future | 100 pass | 100 fail (F1) |
| reversed | 100 fail (F1) | 100 fail (F1) |
| contents | 100 pass | 100 pass |
| conditional | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 43 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The 17 earlier paired examples also reproduced their prior results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 12, 12, 12, 72, 12 (mean 24, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/whale-dungarees/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/whale-dungarees"
git -C "$(git rev-parse --show-toplevel)" archive 3af720c2fce11e55640637f561ca65df8dddfb8f:lifepacks/whale-dungarees | tar -xf - -C "$old/whale-dungarees"
cp adapter/review_scope.py adapter/review_pairs.py "$old/whale-dungarees/adapter/"
(cd "$old/whale-dungarees" && python -B adapter/review_scope.py --baseline) | diff - "$d/before.json"
```
