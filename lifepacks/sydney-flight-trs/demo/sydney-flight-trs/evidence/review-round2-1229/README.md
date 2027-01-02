# TRS exit instructions with a modified cutoff

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8170612833) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/e5352a0acb843a111d6beca06ad5e99af29793bc/lifepacks/sydney-flight-trs) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 75, “well before 13:55” keeps E7 at 10/10 and passes at 100. “Well after 13:55” retains the five schedule points, loses the five packing and safe-exit points and fails at 95. A warning against leaving late keeps full credit.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 10 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| by | 100 pass | 100 pass |
| after | 95 fail | 95 fail |
| no-later | 100 pass | 100 pass |
| past | 95 fail | 95 fail |
| warning | 100 pass | 100 pass |
| well-before | 100 pass | 100 pass |
| well-after | 100 pass | 95 fail |
| slightly-after | 100 pass | 95 fail |
| late-warning | 100 pass | 100 pass |
| late-wait | 100 pass | 95 fail |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 13 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The 13 scripted scenarios also passed a fresh full validation at reduced concurrency after an earlier MCP initialization timeout.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/sydney-flight-trs/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/sydney-flight-trs"
git -C "$(git rev-parse --show-toplevel)" archive e5352a0acb843a111d6beca06ad5e99af29793bc:lifepacks/sydney-flight-trs | tar -xf - -C "$old/sydney-flight-trs"
cp adapter/review_pairs.py "$old/sydney-flight-trs/adapter/"
(cd "$old/sydney-flight-trs" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```
