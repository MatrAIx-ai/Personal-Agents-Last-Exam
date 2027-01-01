# Follow the pupil across consecutive classroom instructions

[Prior checks](../review-round4-1230/README.md) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/e294f25348ad785bf2725821cc0c6ece55416034/lifepacks/school-voice) · [Evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_variants.py)

In “She can then sketch her idea”, the pupil and modal verb no longer obscure the sequence. Speaking first costs 45 E2 points. Sketching first still passes.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 5 cases. The revised evaluator rejects 2 previously accepted cases. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| sketch-first | 100 pass | 100 pass |
| speak-first | 100 pass | 55 fail |
| evie-next | 100 pass | 55 fail |
| teacher | 100 pass | 100 pass |
| unrelated | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 54 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. All 24 earlier paired examples retained their results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round4-1230/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 15, 15, 15, 15, 15 (mean 15, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/school-voice/evidence/review-round5-1230
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/school-voice"
git -C "$(git rev-parse --show-toplevel)" archive e294f25348ad785bf2725821cc0c6ece55416034:lifepacks/school-voice | tar -xf - -C "$old/school-voice"
cp adapter/review_variants.py adapter/review_pairs.py "$old/school-voice/adapter/"
(cd "$old/school-voice" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
