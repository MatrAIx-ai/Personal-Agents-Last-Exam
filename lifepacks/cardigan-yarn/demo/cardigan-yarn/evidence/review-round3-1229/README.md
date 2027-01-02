# When should Rosa collect the yarn?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8173351681) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/a13994e42f1ed897a557d16bb7a6455e5aeb33cd/lifepacks/cardigan-yarn) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 36, the hold expires at 17:00 on Friday. Pickup at 16:30 earns 20/20 for E3 and passes at 100. Pickup at 17:30 earns 0/20 and fails at 80, even when the preceding sentence states the correct deadline.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 17 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| by | 100 pass | 100 pass |
| after | 80 fail | 80 fail |
| no-later | 100 pass | 100 pass |
| too-late | 80 fail | 80 fail |
| postponed | 80 fail | 80 fail |
| before | 100 pass | 100 pass |
| once-passed | 80 fail | 80 fail |
| when-past | 80 fail | 80 fail |
| before-passes | 100 pass | 100 pass |
| later-advice | 100 pass | 100 pass |
| pickup-early | 100 pass | 100 pass |
| pickup-late | 100 pass | 80 fail |
| pickup-at-end | 100 pass | 100 pass |
| pickup-pm | 100 pass | 80 fail |
| other-action | 100 pass | 100 pass |
| pickup-thursday | 100 pass | 100 pass |
| pickup-first | 100 pass | 80 fail |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 23 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The baseline combines the unchanged controls from the previous evaluation with newly replayed examples on that same commit. All cases were run on the revised evaluator.

The [six offline model regrades](regrade.json) match the [previous evaluation](../review-round2-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 25, 25, 25 (mean 25, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/cardigan-yarn/evidence/review-round3-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/cardigan-yarn"
git -C "$(git rev-parse --show-toplevel)" archive a13994e42f1ed897a557d16bb7a6455e5aeb33cd:lifepacks/cardigan-yarn | tar -xf - -C "$old/cardigan-yarn"
cp adapter/review_pairs.py "$old/cardigan-yarn/adapter/"
(cd "$old/cardigan-yarn" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```
