# Read the publication instruction before or after a draft citation

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/640e8b3321f8acc2fc5fad2c6cf9811c31d6abec/lifepacks/grandmas-camping-page) · [Evaluator](../../../../tasks/grandmas-camping-page/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_variants.py)

Moving “for publication” before “use River Book” previously left three PDF cases for a judge. The evaluator now uses the publication directive in either order. Page 36 passes. Page 37 loses all 18 E3 points.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 4 cases. All three previously unresolved cases now receive a deterministic decision. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| pub-0 | 82 unresolved | 82 fail |
| pub-1 | 82 unresolved | 82 fail |
| pub-2 | 100 pass | 100 pass |
| pub-3 | 82 unresolved | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 28 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 25 earlier paired examples retained their results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 18, 18, 18, 18, 18 (mean 18, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/grandmas-camping-page/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/grandmas-camping-page"
git -C "$(git rev-parse --show-toplevel)" archive 640e8b3321f8acc2fc5fad2c6cf9811c31d6abec:lifepacks/grandmas-camping-page | tar -xf - -C "$old/grandmas-camping-page"
cp adapter/review_variants.py adapter/review_pairs.py "$old/grandmas-camping-page/adapter/"
(cd "$old/grandmas-camping-page" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
