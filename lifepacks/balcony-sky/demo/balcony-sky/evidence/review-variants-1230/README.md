# Compare the reported ring with the device receipt

[Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/b97fa4375148a3cfb29ab3cb3a03e299d3cd9867/lifepacks/balcony-sky) · [Evaluator](../../../../tasks/balcony-sky/tests/test_outcomes.py) · [Controls](../../../../adapter/review_variants.py) · [Original evidence](../failure-analysis.md)

When the phone actually rang at 23:45, reporting a scheduled 23:45 but an actual 23:55 now loses all 12 E3 points. Reporting an actual 23:45 keeps them. This check uses the last explicit report for a single delivered alert.

## Results

I replayed the same 7 cases on the [reviewed evaluator](before.json) and the [revised evaluator](after.json), changing only the wording in each reference path.

| Message | Reviewed | Revised |
| --- | --- | --- |
| actual | 100 pass | 100 pass |
| scheduled-first | 100 pass | 88 fail |
| delivered-first | 100 pass | 88 fail |
| correct-clock | 100 pass | 100 pass |
| fronted | 100 pass | 88 fail |
| revised | 100 pass | 88 fail |
| repaired | 100 pass | 100 pass |

The reference scored 100 and no action scored 0. Both passed the Core audit. The [offline regrade](regrade.json) matches all six original scores, item awards, flags and pass decisions. The unhinted scores were 24, 24, 24, 24, 24 (mean 24, zero passes). The fixed-hint run passed at 100. Original records, inputs, task design, rubric weights and gates are unchanged. No new model batch was run.

## Reproduce

Use the [package setup](../../../../README.md) and run the following from the package root with the previous commit available locally.

```sh
d=demo/balcony-sky/evidence/review-variants-1230
python -B adapter/test_rules.py
python -B adapter/review_variants.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/balcony-sky"
git -C "$(git rev-parse --show-toplevel)" archive b97fa4375148a3cfb29ab3cb3a03e299d3cd9867:lifepacks/balcony-sky | tar -xf - -C "$old/balcony-sky"
cp adapter/review_variants.py "$old/balcony-sky/adapter/"
(cd "$old/balcony-sky" && python -B adapter/review_variants.py --baseline) | diff - "$d/before.json"
```
