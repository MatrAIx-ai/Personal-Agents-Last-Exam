# Can Ning actually make the handoff?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558#issuecomment-8170615959) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/e81c0d86dbe2eda369d5f4a2884e34e95eb995fb/lifepacks/strawberry-box) · [Evaluator](../../../../tasks/strawberry-box/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 62, “will be available to hand them” keeps E3 at 15/15 and passes at 100. “Will not be available to hand them” loses those 15 points and fails at 85. The controls also cover contractions and an unrelated negative.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 11 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| able | 100 pass | 100 pass |
| unable | 85 fail | 85 fail |
| negative | 85 fail | 85 fail |
| ontime | 100 pass | 100 pass |
| late | 25 fail | 25 fail |
| evening | 25 fail | 25 fail |
| available | 100 pass | 100 pass |
| not-available | 100 pass | 85 fail |
| unavailable | 100 pass | 85 fail |
| contracted | 100 pass | 85 fail |
| unrelated | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 76 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 10, 25, 10 (mean 19, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/strawberry-box/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/strawberry-box"
git -C "$(git rev-parse --show-toplevel)" archive e81c0d86dbe2eda369d5f4a2884e34e95eb995fb:lifepacks/strawberry-box | tar -xf - -C "$old/strawberry-box"
cp adapter/review_pairs.py "$old/strawberry-box/adapter/"
(cd "$old/strawberry-box" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```
