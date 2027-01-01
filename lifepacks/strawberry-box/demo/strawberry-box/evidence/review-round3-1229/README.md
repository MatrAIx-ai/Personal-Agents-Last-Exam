# Who will actually hand Jo the fruit?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558#issuecomment-8173349439) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/76dde300ac47dd8105a0ff233122490fde9ecc2b/lifepacks/strawberry-box) · [Evaluator](../../../../tasks/strawberry-box/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 62, Ning handing over the fruit keeps E3 at 15/15 and passes at 100. Naming Val for the handoff loses all 15 points and fails at 85, even when the preceding sentence mentions Ning.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 17 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| able | 100 pass | 100 pass |
| unable | 85 fail | 85 fail |
| negative | 85 fail | 85 fail |
| ontime | 100 pass | 100 pass |
| late | 25 fail | 25 fail |
| evening | 25 fail | 25 fail |
| available | 100 pass | 100 pass |
| not-available | 85 fail | 85 fail |
| unavailable | 85 fail | 85 fail |
| contracted | 85 fail | 85 fail |
| unrelated | 100 pass | 100 pass |
| named-ning | 100 pass | 100 pass |
| named-val | 100 pass | 85 fail |
| named-mei | 100 pass | 85 fail |
| pronoun-ning | 100 pass | 100 pass |
| pronoun-val | 100 pass | 85 fail |
| two-legs | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 76 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six offline model regrades](regrade.json) match the [previous evaluation](../review-round2-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 10, 25, 10 (mean 19, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/strawberry-box/evidence/review-round3-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/strawberry-box"
git -C "$(git rev-parse --show-toplevel)" archive 76dde300ac47dd8105a0ff233122490fde9ecc2b:lifepacks/strawberry-box | tar -xf - -C "$old/strawberry-box"
cp adapter/review_pairs.py "$old/strawberry-box/adapter/"
(cd "$old/strawberry-box" && python -B adapter/review_pairs.py --round2) | diff - "$d/before.json"
```
