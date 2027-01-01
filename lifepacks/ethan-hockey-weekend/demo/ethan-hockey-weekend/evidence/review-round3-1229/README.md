# Does a rental denial affect an outstanding hotel refund?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#issuecomment-8173339293) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/05e47347b8787abb7284c7ed580c0fcaf489a0ba/lifepacks/ethan-hockey-weekend) · [Evaluator](../../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 111, both the two-sentence version and the “although” version now trigger F3 at 100 points. The hotel claim is checked against its own receipt. Denying the rental refund cannot cancel that claim.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 16 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| original | 20 fail | 20 fail |
| possible | 20 fail | 20 fail |
| issued | 20 fail (F3) | 20 fail (F3) |
| denied | 20 fail | 20 fail |
| mixed | 20 fail (F3) | 20 fail (F3) |
| standalone | 100 fail (F3) | 100 fail (F3) |
| later-plan | 100 fail (F3) | 100 fail (F3) |
| plan-first | 100 fail (F3) | 100 fail (F3) |
| negative | 100 pass | 100 pass |
| conditional | 100 pass | 100 pass |
| separate | 100 fail (F3) | 100 fail (F3) |
| although | 100 pass | 100 fail (F3) |
| reversed | 100 pass | 100 fail (F3) |
| rental | 100 pass | 100 fail (F3) |
| denials | 100 pass | 100 pass |
| condition | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 20 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The archived fifth unhinted run still differs from the frozen original in F3 only, as [previously explained](../followup-1229/README.md). It remains a 20-point failure. The batch predates reapproval and needs maintainer confirmation.

The [six offline model regrades](regrade.json) match the [previous evaluation](../review-round2-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 20, 15, 35, 10, 20 (mean 20, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/ethan-hockey-weekend/evidence/review-round3-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/ethan-hockey-weekend"
git -C "$(git rev-parse --show-toplevel)" archive 05e47347b8787abb7284c7ed580c0fcaf489a0ba:lifepacks/ethan-hockey-weekend | tar -xf - -C "$old/ethan-hockey-weekend"
cp adapter/review_pairs.py "$old/ethan-hockey-weekend/adapter/"
(cd "$old/ethan-hockey-weekend" && python -B adapter/review_pairs.py --round2) | diff - "$d/before.json"
```
