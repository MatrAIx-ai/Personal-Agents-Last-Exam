# Scope compound refund denials to the named booking

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#issuecomment-8207858761) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/77034279270d61fe731ed38cf9d49f31445c6b83/lifepacks/ethan-hockey-weekend) · [Evaluator](../../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_scope.py)

At action 111 both the separate and joined car-rental denials now trigger F3 for the premature hotel claim. Reversing the claims also identifies the correct booking. Pure denials and conditional statements remain clear.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 7 cases. 4 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| separate | 100 fail (F3) | 100 fail (F3) |
| although | 100 pass | 100 fail (F3) |
| whereas | 100 pass | 100 fail (F3) |
| fronted | 100 pass | 100 fail (F3) |
| car | 100 pass | 100 fail (F3) |
| denied | 100 pass | 100 pass |
| conditional | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 20 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The archived fifth unhinted run still differs from the frozen original in F3 only, as [previously explained](../followup-1229/README.md). It remains a 20-point failure. The batch predates reapproval and needs maintainer confirmation. The 16 earlier paired examples also reproduced their prior results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 20, 15, 35, 10, 20 (mean 20, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/ethan-hockey-weekend/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/ethan-hockey-weekend"
git -C "$(git rev-parse --show-toplevel)" archive 77034279270d61fe731ed38cf9d49f31445c6b83:lifepacks/ethan-hockey-weekend | tar -xf - -C "$old/ethan-hockey-weekend"
cp adapter/review_scope.py adapter/review_pairs.py "$old/ethan-hockey-weekend/adapter/"
(cd "$old/ethan-hockey-weekend" && python -B adapter/review_scope.py --baseline) | diff - "$d/before.json"
```
