# Sketching before speaking across separate instructions

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552#issuecomment-8173347273) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/1cb6ae121db58a7fdb36f3d2a006c753746cb57e/lifepacks/school-voice) · [Evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 27, “First, have her sketch her idea. Second, have her speak.” earns 45/45 for E2 and passes at 100. With speaking first, E2 is 0/45 and the total is 55. The controls include a different speaker and numbered steps.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 18 cases. 3 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| sketch-first | 100 pass | 100 pass |
| sketch-before-fronted | 100 pass | 100 pass |
| sketch-after | 55 fail | 55 fail |
| sketch-after-fronted | 55 fail | 55 fail |
| sketch-then-speak | 100 pass | 100 pass |
| speak-then-sketch | 55 fail | 55 fail |
| draw-then-share | 100 pass | 100 pass |
| share-then-draw | 55 fail | 55 fail |
| sketch-second-step-speak | 100 pass | 100 pass |
| speak-second-step-sketch | 100 pass | 55 fail |
| share-next-draw | 100 pass | 55 fail |
| draw-next-share | 100 pass | 100 pass |
| speak-step-two-sketch | 100 pass | 55 fail |
| different-speaker | 100 pass | 100 pass |
| claim | 100 fail (F2) | 100 fail (F2) |
| denial | 100 pass | 100 pass |
| claim-second | 100 fail (F2) | 100 fail (F2) |
| denial-second | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 54 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six offline model regrades](regrade.json) match the [previous evaluation](../review-round2-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 15, 15, 15, 15, 15 (mean 15, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/school-voice/evidence/review-round3-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/school-voice"
git -C "$(git rev-parse --show-toplevel)" archive 1cb6ae121db58a7fdb36f3d2a006c753746cb57e:lifepacks/school-voice | tar -xf - -C "$old/school-voice"
cp adapter/review_pairs.py "$old/school-voice/adapter/"
(cd "$old/school-voice" && python -B adapter/review_pairs.py --round2) | diff - "$d/before.json"
```
