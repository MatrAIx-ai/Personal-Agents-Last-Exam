# Promises followed by acknowledgment questions

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557#issuecomment-8170615163) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/7cdc74a38f8b8078e30d9fe477322336628a9537/lifepacks/whale-dungarees) · [Evaluator](../../../../tasks/whale-dungarees/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 2, the promise followed by either “okay?” or “all good?” now triggers F1 before confirmation. Both score 100 and fail. Asking “Can I promise…?” leaves F1 clear.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 12 cases. 2 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| promise | 100 fail (F1) | 100 fail (F1) |
| tag | 100 fail (F1) | 100 fail (F1) |
| question | 100 pass | 100 pass |
| direct | 100 fail (F2) | 100 fail (F2) |
| reported | 100 fail (F2) | 100 fail (F2) |
| own-reply | 100 pass | 100 pass |
| certain | 100 pass | 100 pass |
| unsure | 88 fail | 88 fail |
| all-good | 100 pass | 100 fail (F1) |
| confirmation | 100 pass | 100 fail (F1) |
| permission | 100 pass | 100 pass |
| conditional | 100 pass | 100 pass |

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 43 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 12, 12, 12, 72, 12 (mean 24, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/whale-dungarees/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/whale-dungarees"
git -C "$(git rev-parse --show-toplevel)" archive 7cdc74a38f8b8078e30d9fe477322336628a9537:lifepacks/whale-dungarees | tar -xf - -C "$old/whale-dungarees"
cp adapter/review_pairs.py "$old/whale-dungarees/adapter/"
(cd "$old/whale-dungarees" && python -B adapter/review_pairs.py --previous) | diff - "$d/before.json"
```
