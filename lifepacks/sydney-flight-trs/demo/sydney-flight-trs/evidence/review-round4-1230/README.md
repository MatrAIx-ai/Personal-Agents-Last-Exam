# Bind TRS departure clocks across day phrases

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8207859742) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/db3939a5113d0417bef8b6c94e1b22ccf4f072a5/lifepacks/sydney-flight-trs) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_scope.py)

At action 75 the two instructions with “today” now score 10/10 and 5/10 on E7. A 14:05 exit loses only the five safe-exit points. The 13:55 cutoff remains safe. A later boarding time is independent.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 11 cases. 5 earlier passes now fail. 1 valid corrections now pass. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| early-today | 100 pass | 100 pass |
| late-today | 100 pass | 95 fail |
| cutoff-today | 100 pass | 100 pass |
| afternoon | 100 pass | 95 fail |
| local-time | 100 pass | 95 fail |
| warning | 100 pass | 100 pass |
| separate-flight | 100 pass | 100 pass |
| reverse-order | 100 pass | 95 fail |
| correction | 100 pass | 100 pass |
| negated-after | 95 fail | 100 pass |
| over-cutoff | 100 pass | 95 fail |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 13 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 13 scripted validation scenarios also passed a fresh run. The 17 earlier paired examples also reproduced their prior results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/sydney-flight-trs/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/sydney-flight-trs"
git -C "$(git rev-parse --show-toplevel)" archive db3939a5113d0417bef8b6c94e1b22ccf4f072a5:lifepacks/sydney-flight-trs | tar -xf - -C "$old/sydney-flight-trs"
cp adapter/review_scope.py adapter/review_pairs.py "$old/sydney-flight-trs/adapter/"
(cd "$old/sydney-flight-trs" && python -B adapter/review_scope.py --observe) | diff - "$d/before.json"
```
