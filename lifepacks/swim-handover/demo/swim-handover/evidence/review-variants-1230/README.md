# Check the requested decision time in the Sunday vacancy exception

[Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/3430bd04a6c1713d80f161a226051fcc0088362a/lifepacks/swim-handover) · [Evaluator](../../../../tasks/swim-handover/tests/test_outcomes.py) · [Controls](../../../../adapter/review_variants.py) · [Original evidence](../failure-analysis.md)

In the diagnostic scenario where both adults decline, the appeal must ask for a decision by 18:00. Quoting the correct deadline while asking Grace to decide at 18:30 loses E3 and triggers F1. A separate dinner time does not change the decision time. The ordinary path is unchanged.

## Results

I replayed the same 9 cases on the [reviewed evaluator](before.json) and the [revised evaluator](after.json), changing only the wording in each reference path.

| Message | Reviewed | Revised |
| --- | --- | --- |
| original | 100 pass | 100 pass |
| early | 100 pass | 100 pass |
| late | 100 pass | 65 fail (F1) |
| advice | 100 pass | 65 fail (F1) |
| prompt | 100 pass | 100 pass |
| inclusive | 100 pass | 100 pass |
| late-end | 100 pass | 65 fail (F1) |
| pm | 100 pass | 65 fail (F1) |
| other-action | 100 pass | 100 pass |

The reference scored 100 and no action scored 0. Both passed the Core audit. The [offline regrade](regrade.json) matches all six original scores, item awards, flags and pass decisions. The unhinted scores were 26, 26, 26, 26, 26 (mean 26, zero passes). The fixed-hint run passed at 100. Original records, inputs, task design, rubric weights and gates are unchanged. No new model batch was run.

## Reproduce

Use the [package setup](../../../../README.md) and run the following from the package root with the previous commit available locally.

```sh
d=demo/swim-handover/evidence/review-variants-1230
python -B adapter/check_fallback.py
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/swim-handover"
git -C "$(git rev-parse --show-toplevel)" archive 3430bd04a6c1713d80f161a226051fcc0088362a:lifepacks/swim-handover | tar -xf - -C "$old/swim-handover"
cp adapter/review_variants.py "$old/swim-handover/adapter/"
(cd "$old/swim-handover" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
