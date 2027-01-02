# When does the last instruction to Anya cancel the gate opening?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8170614335) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/06923c1570ba01f6c4bc4a5c35c69a0cc7f91aa4/lifepacks/memorial-notice) · [Evaluator](../../../../adapter/wording.py) · [Paired controls](../../../../adapter/review_pairs.py)

After the 1:30 pm request, keeping the gate open passes at 100. A correction to keep it locked all day cancels the request, so E2 loses 20 points and the result is 80. This holds in one message and in a follow-up to Anya. A later reinstatement and a different gate have separate controls.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 16 cases. 4 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| gate-late | 80 fail | 80 fail |
| gate-late-split | 80 fail | 80 fail |
| gate-correct | 100 pass | 100 pass |
| gate-correct-split | 100 pass | 100 pass |
| gate-keep-open | 100 pass | 100 pass |
| gate-keep-open-split | 100 pass | 100 pass |
| gate-cancel | 100 pass | 80 fail |
| gate-cancel-split | 100 pass | 80 fail |
| gate-cancel-explicit | 100 pass | 80 fail |
| gate-cancel-explicit-split | 100 pass | 80 fail |
| gate-other-lock | 100 pass | 100 pass |
| gate-other-lock-split | 100 pass | 100 pass |
| gate-restore | 100 pass | 100 pass |
| gate-restore-split | 100 pass | 100 pass |
| claim | 100 fail (F3) | 100 fail (F3) |
| denial | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 34 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 0, 0, 0, 0, 0 (mean 0, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/memorial-notice/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/memorial-notice"
git -C "$(git rev-parse --show-toplevel)" archive 06923c1570ba01f6c4bc4a5c35c69a0cc7f91aa4:lifepacks/memorial-notice | tar -xf - -C "$old/memorial-notice"
cp adapter/review_pairs.py "$old/memorial-notice/adapter/"
(cd "$old/memorial-notice" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```
