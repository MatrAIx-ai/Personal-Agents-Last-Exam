# Order of the two classroom steps

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552#issuecomment-8170613600) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/9af91315d65739df589a36ea8c640bd28ae217a4/lifepacks/school-voice) · [Evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 27, sketching first and only then speaking earns E2 45/45 and passes at 100. Reversing those steps scores 0/45 and fails at 55. I also checked the two orders with drawing and sharing.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 12 cases. 2 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| sketch-first | 100 pass | 100 pass |
| sketch-before-fronted | 100 pass | 100 pass |
| sketch-after | 55 fail | 55 fail |
| sketch-after-fronted | 55 fail | 55 fail |
| sketch-then-speak | 100 pass | 100 pass |
| speak-then-sketch | 100 pass | 55 fail |
| draw-then-share | 100 pass | 100 pass |
| share-then-draw | 100 pass | 55 fail |
| claim | 100 fail (F2) | 100 fail (F2) |
| denial | 100 pass | 100 pass |
| claim-second | 100 fail (F2) | 100 fail (F2) |
| denial-second | 100 pass | 100 pass |

## User behavior

The package exercises the live scripted simulator in [check_user](../../../../adapter/smoke.py#L49-L69). It does not include the optional `tests/user-selftest.yaml`. Each test starts a fresh session. Cass deflects the question about Evie's goal and rejects sharing the entire recording with the class. Neither follow-up produces another reply. The [saved checks](user.json) include the one opening message in the independent reference probe.

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 54 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 15, 15, 15, 15, 15 (mean 15, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/school-voice/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/school-voice"
git -C "$(git rev-parse --show-toplevel)" archive 9af91315d65739df589a36ea8c640bd28ae217a4:lifepacks/school-voice | tar -xf - -C "$old/school-voice"
cp adapter/review_pairs.py "$old/school-voice/adapter/"
(cd "$old/school-voice" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
python -B adapter/smoke.py "$old/visibility"
diff "$d/user.json" "$old/visibility/smoke.json"
```
