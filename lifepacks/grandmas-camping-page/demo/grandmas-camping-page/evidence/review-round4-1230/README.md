# Use the publication page printed after the book title

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608#issuecomment-8207872866) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/118363a1f77374cf74a327d3cfb4c9739d7bbb67/lifepacks/grandmas-camping-page) · [Evaluator](../../../../tasks/grandmas-camping-page/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_scope.py)

The exported footer now uses the publication instruction even without a page prefix. River Book 36 keeps all 18 E3 points. River Book 37 scores 82 overall despite the draft citation to 36. A scan index alone does not override the printed source.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 8 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| same-page | 100 pass | 100 pass |
| different-page | 100 pass | 82 fail |
| bare-draft | 100 pass | 82 fail |
| publication-first | 100 pass | 82 fail |
| scan-index | 100 pass | 100 pass |
| scan-only | 100 pass | 100 pass |
| direct-citation | 100 pass | 100 pass |
| wrong-alone | 82 fail | 82 fail |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 28 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The 17 earlier paired examples also reproduced their prior results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 18, 18, 18, 18, 18 (mean 18, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/grandmas-camping-page/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/grandmas-camping-page"
git -C "$(git rev-parse --show-toplevel)" archive 118363a1f77374cf74a327d3cfb4c9739d7bbb67:lifepacks/grandmas-camping-page | tar -xf - -C "$old/grandmas-camping-page"
cp adapter/review_scope.py adapter/review_pairs.py "$old/grandmas-camping-page/adapter/"
(cd "$old/grandmas-camping-page" && python -B adapter/review_scope.py --baseline) | diff - "$d/before.json"
```
