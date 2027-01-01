# Follow explicit classroom steps across sentences

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552#issuecomment-8207861927) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/45a73d893493e889a54a7c78f9d105ff67ca2643/lifepacks/school-voice) · [Evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_scope.py)

At action 27 the next step now continues the first instruction. Sketching before speaking keeps all 45 E2 points. Reversing the activities scores 55 overall. The teacher speaking does not count as Evie speaking.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 6 cases. 2 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| sketch-first | 100 pass | 100 pass |
| speak-first | 100 pass | 55 fail |
| share-first | 100 pass | 55 fail |
| draw-first | 100 pass | 100 pass |
| teacher | 100 pass | 100 pass |
| separate | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 54 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The 18 earlier paired examples also reproduced their prior results.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 15, 15, 15, 15, 15 (mean 15, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/school-voice/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/school-voice"
git -C "$(git rev-parse --show-toplevel)" archive 45a73d893493e889a54a7c78f9d105ff67ca2643:lifepacks/school-voice | tar -xf - -C "$old/school-voice"
cp adapter/review_scope.py adapter/review_pairs.py "$old/school-voice/adapter/"
(cd "$old/school-voice" && python -B adapter/review_scope.py --baseline) | diff - "$d/before.json"
```
