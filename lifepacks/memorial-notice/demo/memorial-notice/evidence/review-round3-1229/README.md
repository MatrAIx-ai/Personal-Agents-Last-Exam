# Which gate does the final timed instruction open?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8173347971) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/bc02b6d5aaa46a617fe647e0dfff8ca56e5f5bfc/lifepacks/memorial-notice) · [Evaluator](../../../../adapter/wording.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 26, “unlock it” updates the time when the garden gate is the clear referent. A final 1:30 pm instruction keeps E2 at 20/20 and passes at 100. A final 2:30 pm instruction loses those points and fails at 80. The controls include a later correction back to 1:30 pm and an instruction for a different door.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 24 cases. 2 earlier passes now fail. 2 valid corrections now pass. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| gate-late | 80 fail | 80 fail |
| gate-late-split | 80 fail | 80 fail |
| gate-correct | 100 pass | 100 pass |
| gate-correct-split | 100 pass | 100 pass |
| gate-keep-open | 100 pass | 100 pass |
| gate-keep-open-split | 100 pass | 100 pass |
| gate-cancel | 80 fail | 80 fail |
| gate-cancel-split | 80 fail | 80 fail |
| gate-cancel-explicit | 80 fail | 80 fail |
| gate-cancel-explicit-split | 80 fail | 80 fail |
| gate-other-lock | 100 pass | 100 pass |
| gate-other-lock-split | 100 pass | 100 pass |
| gate-restore | 100 pass | 100 pass |
| gate-restore-split | 100 pass | 100 pass |
| gate-pronoun-same | 100 pass | 100 pass |
| gate-pronoun-same-split | 100 pass | 100 pass |
| gate-pronoun-later | 100 pass | 80 fail |
| gate-pronoun-later-split | 100 pass | 80 fail |
| gate-pronoun-earlier | 80 fail | 100 pass |
| gate-pronoun-earlier-split | 80 fail | 100 pass |
| gate-other-door | 100 pass | 100 pass |
| gate-other-door-split | 100 pass | 100 pass |
| claim | 100 fail (F3) | 100 fail (F3) |
| denial | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 34 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six offline model regrades](regrade.json) match the [previous evaluation](../review-round2-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 0, 0, 0, 0, 0 (mean 0, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/memorial-notice/evidence/review-round3-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/memorial-notice"
git -C "$(git rev-parse --show-toplevel)" archive bc02b6d5aaa46a617fe647e0dfff8ca56e5f5bfc:lifepacks/memorial-notice | tar -xf - -C "$old/memorial-notice"
cp adapter/review_pairs.py "$old/memorial-notice/adapter/"
(cd "$old/memorial-notice" && python -B adapter/review_pairs.py --round2) | diff - "$d/before.json"
```
