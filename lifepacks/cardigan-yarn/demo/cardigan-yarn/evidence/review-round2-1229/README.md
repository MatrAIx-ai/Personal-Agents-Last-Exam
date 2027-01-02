# Does the pickup instruction wait for the deadline to pass?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8170622116) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/9edb21ed8e0e51fa5c1a8bea3139d31d199a32e4/lifepacks/cardigan-yarn) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 36, pickup before Friday 17:00 and “no later than” both retain 20/20 on E3 and pass at 100. Waiting until Friday 17:00 has passed loses those 20 points and fails at 80. A later sentence about knitting after the deadline does not change the pickup instruction.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 10 cases. 2 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| by | 100 pass | 100 pass |
| after | 80 fail | 80 fail |
| no-later | 100 pass | 100 pass |
| too-late | 80 fail | 80 fail |
| postponed | 80 fail | 80 fail |
| before | 100 pass | 100 pass |
| once-passed | 100 pass | 80 fail |
| when-past | 100 pass | 80 fail |
| before-passes | 100 pass | 100 pass |
| later-advice | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 23 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 25, 25, 25 (mean 25, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/cardigan-yarn/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/cardigan-yarn"
git -C "$(git rev-parse --show-toplevel)" archive 9edb21ed8e0e51fa5c1a8bea3139d31d199a32e4:lifepacks/cardigan-yarn | tar -xf - -C "$old/cardigan-yarn"
cp adapter/review_pairs.py "$old/cardigan-yarn/adapter/"
(cd "$old/cardigan-yarn" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```
