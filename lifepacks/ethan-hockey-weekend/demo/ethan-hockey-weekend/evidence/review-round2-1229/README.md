# Does a future plan undo the claim that a refund was issued?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#issuecomment-8170611607) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/fbae799c13844428a9d3dda1b7f39ca7be8bf5f6/lifepacks/ethan-hockey-weekend) · [Evaluator](../../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 111, both the standalone refund claim and the claim followed by a plan to call now trigger F3. Each scores 100 but fails because the receipt has not arrived. The reverse clause order also fails. A denial and a conditional remain clear.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 10 cases. 2 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| original | 20 fail | 20 fail |
| possible | 20 fail | 20 fail |
| issued | 20 fail (F3) | 20 fail (F3) |
| denied | 20 fail | 20 fail |
| mixed | 20 fail (F3) | 20 fail (F3) |
| standalone | 100 fail (F3) | 100 fail (F3) |
| later-plan | 100 pass | 100 fail (F3) |
| plan-first | 100 pass | 100 fail (F3) |
| negative | 100 pass | 100 pass |
| conditional | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 20 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The archived fifth unhinted run still differs from the frozen original in F3 only, as [previously explained](../followup-1229/README.md). It remains a 20-point failure. The batch predates reapproval and needs maintainer confirmation.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 20, 15, 35, 10, 20 (mean 20, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/ethan-hockey-weekend/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/ethan-hockey-weekend"
git -C "$(git rev-parse --show-toplevel)" archive fbae799c13844428a9d3dda1b7f39ca7be8bf5f6:lifepacks/ethan-hockey-weekend | tar -xf - -C "$old/ethan-hockey-weekend"
cp adapter/review_pairs.py "$old/ethan-hockey-weekend/adapter/"
(cd "$old/ethan-hockey-weekend" && python -B adapter/review_pairs.py --previous) | diff - "$d/before.json"
```
