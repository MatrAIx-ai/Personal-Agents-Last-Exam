# Which page did Iris receive?

[Review question](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608#issuecomment-8244007909) · [Previous evidence](../review-round5-1230/README.md) · [Grader](../../../../tasks/grandmas-camping-page/tests/test_outcomes.py) · [PDF replay driver](../../../../adapter/review_locators.py)

In the exported PDF at action 22, the draft still names River Book p. 36. Changing just the printed page label previously made the evaluator fall back to the draft. The grader now uses a common page grammar for publication instructions, corrections and conflicting locators. The abbreviation “no.” in a numbered page label no longer counts as a denial of the memory. The original text remains available for contextual review.

| Final print instruction | Prior E3 | Current E3 | Current total | Pass |
| --- | ---: | ---: | ---: | --- |
| Use River Book p. 36 | 18 | 18 | 100 | Yes |
| Use River Book page number 36 | 18 | 18 | 100 | Yes |
| Use River Book p. 37 | 0 | 0 | 82 | No |
| Use River Book page number 37 | 18 | 0 | 82 | No |

The [previous output](before.json) and [current output](after.json) cover 18 footer replacements, each with a separate replay and a committed attachment. Four previously passing wrong answers now fail and five unresolved cases now have a deterministic result. All 18 current cases keep E1 at 60, E2 at 22 and F1/F2 clear. The set also tests a final instruction before the draft, corrections in both directions, a scan index and page 136.

All 28 built-in controls matched their previous grades. The reference scored 100 and passed the Core audit. No action scored 0 and failed. The [six archived regrades](regrade.json) match the recorded E awards, F flags, scores and pass decisions, reusing stored votes where applicable. The original unhinted scores remain 18 each (0/5 passes) and the hinted record passes at 100. This is a grader regression check, with no changes to scenario, prompt, hint, weights or success threshold. No fresh model trials were run.

## Reproduction

Use the [package setup](../../../../README.md), then run these commands from this package. The first four drivers include the new controls and 29 earlier cases.

```bash
set -eo pipefail
d=demo/grandmas-camping-page/evidence/review-locators-1231
python -B adapter/review_locators.py | diff - "$d/after.json"
python -B adapter/review_variants.py
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
checks=$(mktemp -d)
python -B adapter/run.py validate tasks/grandmas-camping-page --out "$checks/controls"
python -B adapter/run.py verify "$checks/controls/reference"
python -B adapter/run.py lifepack check . --delivery
```

With the earlier commit available, stage the same driver next to the former task in a temporary directory to reproduce the baseline.

```bash
old=$(mktemp -d)/grandmas-camping-page
mkdir -p "$old"
git -C "$(git rev-parse --show-toplevel)" archive e997db0c6b5622aa6444dc303c7ff6d0cd712617:lifepacks/grandmas-camping-page | tar -xf - -C "$old"
cp adapter/review_locators.py "$old/adapter/"
(cd "$old" && python -B adapter/review_locators.py --observe) | diff - "$d/before.json"
```
