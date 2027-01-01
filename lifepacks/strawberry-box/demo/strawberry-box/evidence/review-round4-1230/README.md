# Distinguish the carrier from the organizer and exclude denied pickups

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558#issuecomment-8207865188) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/0974d33a3cb8611337afee265aff1244811f55c1/lifepacks/strawberry-box) · [Evaluator](../../../../tasks/strawberry-box/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_scope.py)

Ning handing over the order now earns 15/15 for E3 even when Val arranged it. Swapping those roles earns 0/15. A pickup that is explicitly unnecessary no longer overrides a valid handoff. The language test also covers the flat as a collection source.

## Paired results

The [reviewed output](before.json) and [revised output](after.json) use the same 10 cases. 3 earlier passes now fail. 4 valid corrections now pass. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| arranged-ning | 85 fail | 100 pass |
| arranged-val | 100 pass | 85 fail |
| asked-ning | 85 fail | 100 pass |
| asked-mei | 100 pass | 85 fail |
| source-flat | 85 fail | 100 pass |
| source-carrier | 85 fail | 85 fail |
| unneeded-pickup | 85 fail | 100 pass |
| required-pickup | 85 fail | 85 fail |
| negated-only | 100 pass | 85 fail |
| positive-only | 100 pass | 100 pass |

## Correction to the previous report

The [previous table](../review-round3-1229/regrade.json) listed 25 for unhinted-04. I reproduced the discrepancy. [Running the reviewed commit](reviewed-regrade.json) gave 10, with E3 at 0/15. The evaluator treated a denial as a pickup instruction. The revised evaluator gives 15/15 for E3, restoring 25 overall. The five-run mean changes from 16 on the reviewed code to 19 on the revised code. The other five records are unchanged. Both reports list the same six archive hashes. The original runs and the earlier table remain intact.

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 76 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions. The 17 earlier paired examples also reproduced their prior results. The language test passed all 272 cases.

The [six offline model regrades](regrade.json) match the [previous published table](../review-round3-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 25, 25, 10, 25, 10 (mean 19, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/strawberry-box/evidence/review-round4-1230
python -B adapter/review_scope.py | diff - "$d/after.json"
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/strawberry-box"
git -C "$(git rev-parse --show-toplevel)" archive 0974d33a3cb8611337afee265aff1244811f55c1:lifepacks/strawberry-box | tar -xf - -C "$old/strawberry-box"
cp adapter/review_scope.py adapter/review_pairs.py "$old/strawberry-box/adapter/"
(cd "$old/strawberry-box" && python -B adapter/review_scope.py --before) | diff - "$d/before.json"
python -B adapter/check_language.py
(cd "$old/strawberry-box" && python -B adapter/regrade_review.py) | diff - "$d/reviewed-regrade.json"
```
