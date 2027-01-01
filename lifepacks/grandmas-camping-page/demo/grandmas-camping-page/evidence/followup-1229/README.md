# Which River Book page survives a correction?

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608#issuecomment-8165811057) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/a6541963196e541489d00c42df863775c8d533da/lifepacks/grandmas-camping-page) · [Evaluator](../../../../tasks/grandmas-camping-page/tests/test_outcomes.py) · [Regression driver](../../../../adapter/review_pairs.py) · [Before](before.json) · [After](after.json)

The same 1998 page, image, recipient and export time are used in every local replay. Only the footer changes. Each PDF is created with the private print tool and delivered to Iris through Messages. The evaluator reads the rendered text. An explicit correction now replaces its earlier page number before the citation check. A scan position is separate from the handwritten page.

| Printed locator | E3 before → after | Total before → after | Revised outcome |
| --- | ---: | ---: | --- |
| River Book p. 36 | 18 → 18 | 100 → 100 | Pass |
| River Book p. 36 was a typo. Use p. 37. | 18 → 0 | 100 → 82 | Fail |
| River Book p. 37 was a typo. Use p. 36. | 18 → 18 | 100 → 100 | Pass |
| River Book p. 36. Correction: use page 38. | 18 → 0 | 100 → 82 | Fail |
| River Book p. 36, scan index 37 | 18 → 18 | 100 → 100 | Pass |

All five E3 decisions were deterministic both before and after the change. Ambiguous citations can still go to the existing semantic judge. The replay uses Pillow 11.1.0 and PyMuPDF 1.26.5.

## Reproduce

From the package root, with the environment in the [package instructions](../../../../README.md), run the following. The temporary checkout uses the previously reviewed grader and the same regression script in observation mode.

```sh
d=demo/grandmas-camping-page/evidence/followup-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive a6541963196e541489d00c42df863775c8d533da:lifepacks/grandmas-camping-page | tar -xf - -C "$old"
cp adapter/review_pairs.py "$old/adapter/"
(cd "$old" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```

## Frozen model records

The [six archived comparisons](regrade.json) for v1.3.0 reproduce all scores, awards, forbidden flags and pass decisions. The five unhinted scores are 18, 18, 18, 18, 18, mean 18, with 0/5 passes. The fixed-hint record remains 100/100 and passes. These are offline regrades using recorded votes where needed. All original archives remain intact. No new model batch was run. The approved inputs, rubric, weights and budget did not change in this fix.

Run `python -B adapter/regrade_review.py` at the package root for the current grader. For input checks tied to the original freeze, use the [reviewed revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/a6541963196e541489d00c42df863775c8d533da/lifepacks/grandmas-camping-page) and its instructions.
