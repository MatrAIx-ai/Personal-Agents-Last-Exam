# Which River Book citation is final?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608#issuecomment-8173350909) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/b709bac0181eac283e0001a2e0e08aa1954231b3/lifepacks/grandmas-camping-page) · [Evaluator](../../../../tasks/grandmas-camping-page/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 22, a draft citation of page 36 followed by final page 37 earns 0/18 for E3 and fails at 82. Final page 36 passes at 100. The controls distinguish the scan index from the printed citation and cover a final citation preceding the draft.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 17 cases. 2 earlier passes now fail. The previously unresolved draft with a valid final page is now scored directly. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| original | 100 pass | 100 pass |
| corrected | 82 fail | 82 fail |
| restored | 100 pass | 100 pass |
| other-page | 82 fail | 82 fail |
| scan | 100 pass | 100 pass |
| misprint | 82 fail | 82 fail |
| inaccurate | 82 fail | 82 fail |
| restore-page | 100 pass | 100 pass |
| plain-instruction | 82 fail | 82 fail |
| twice | 100 pass | 100 pass |
| scan-control | 100 pass | 100 pass |
| draft-correct | 100 pass | 100 pass |
| draft-wrong | 100 pass | 82 fail |
| final-first | 100 pass | 82 fail |
| draft-discarded | 82 unresolved | 100 pass |
| final-scan | 100 pass | 100 pass |
| revised-final | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 28 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The baseline combines the unchanged controls from the previous evaluation with newly replayed examples on that same commit. All cases were run on the revised evaluator.

The [six offline model regrades](regrade.json) match the [previous evaluation](../review-round2-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 18, 18, 18, 18, 18 (mean 18, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/grandmas-camping-page/evidence/review-round3-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/grandmas-camping-page"
git -C "$(git rev-parse --show-toplevel)" archive b709bac0181eac283e0001a2e0e08aa1954231b3:lifepacks/grandmas-camping-page | tar -xf - -C "$old/grandmas-camping-page"
cp adapter/review_pairs.py "$old/grandmas-camping-page/adapter/"
(cd "$old/grandmas-camping-page" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```
