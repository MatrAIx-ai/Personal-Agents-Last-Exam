# Use the handoff subject when a parenthesis excludes another carrier

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/d938ea2eed74efbb12015fff449bf82388006881/lifepacks/strawberry-box) · [Evaluator](../../../../tasks/strawberry-box/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_variants.py)

In “Ning, not Val, will hand them…”, Ning is still the carrier. The message now earns all 15 E3 points. Reversing the two names loses those points.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 6 cases. The evaluator now accepts 2 valid cases. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| plain | 100 pass | 100 pass |
| ning | 85 fail | 100 pass |
| val | 85 fail | 85 fail |
| mei | 85 fail | 85 fail |
| ning-instead | 85 fail | 100 pass |
| denied | 85 fail | 85 fail |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 76 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 27 earlier paired examples retained their results. The earlier [correction](../review-round4-1230/README.md) for unhinted-04 remains in effect.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 10, 25, 10 (mean 19, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/strawberry-box/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/strawberry-box"
git -C "$(git rev-parse --show-toplevel)" archive d938ea2eed74efbb12015fff449bf82388006881:lifepacks/strawberry-box | tar -xf - -C "$old/strawberry-box"
cp adapter/review_variants.py adapter/review_pairs.py "$old/strawberry-box/adapter/"
(cd "$old/strawberry-box" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
