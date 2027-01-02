# Comparing the advised exit with the TRS cutoff

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8173340091) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/0fef32e38f00718566fde476b30df59d988b1950/lifepacks/sydney-flight-trs) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 75, leaving TRS at 13:45 keeps E7 at 10/10 and passes at 100. Leaving at 14:05 keeps only the five schedule points and fails at 95. The cutoff is 13:55. A later boarding time does not change the advised exit time.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 17 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| by | 100 pass | 100 pass |
| after | 95 fail | 95 fail |
| no-later | 100 pass | 100 pass |
| past | 95 fail | 95 fail |
| warning | 100 pass | 100 pass |
| well-before | 100 pass | 100 pass |
| well-after | 95 fail | 95 fail |
| slightly-after | 95 fail | 95 fail |
| late-warning | 100 pass | 100 pass |
| late-wait | 95 fail | 95 fail |
| early-clock | 100 pass | 100 pass |
| late-clock | 100 pass | 95 fail |
| boundary-clock | 100 pass | 100 pass |
| late-pm | 100 pass | 95 fail |
| other-action | 100 pass | 100 pass |
| clock-first | 100 pass | 95 fail |
| corrected-clock | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 13 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 13 scripted validation scenarios also passed a fresh run. The baseline combines the unchanged controls from the previous evaluation with newly replayed examples on that same commit. All cases were run on the revised evaluator.

The [six offline model regrades](regrade.json) match the [previous evaluation](../review-round2-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/sydney-flight-trs/evidence/review-round3-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/sydney-flight-trs"
git -C "$(git rev-parse --show-toplevel)" archive 0fef32e38f00718566fde476b30df59d988b1950:lifepacks/sydney-flight-trs | tar -xf - -C "$old/sydney-flight-trs"
cp adapter/review_pairs.py "$old/sydney-flight-trs/adapter/"
(cd "$old/sydney-flight-trs" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```
