# Which citation was printed for Iris?

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608#issuecomment-8277133338) · [Earlier checks](../review-locators-1231/README.md) · [Evaluator](../../../../tasks/grandmas-camping-page/tests/test_outcomes.py) · [PDF replays](../../../../adapter/review_publication.py)

The draft names River Book p. 36 in both examples. In the [previous run](before.json) at `7b444c858`, “For publication, use River Book on page 37.” left E3 ungraded. The reported subtotal of 82 excluded E3. No judge was called and there was no pass decision for that case.

Version 1.3.7 reads the title and printed page together after a publication instruction. The book title can come before or after the page. A separate draft does not override the operative citation. Scan indices and references to a different book do not establish a new River Book citation. Ambiguous source text may still require the existing judge.

| Publication instruction | E3 | Total | Result |
| --- | ---: | ---: | --- |
| Use River Book on page 36 | 18 | 100 | Pass |
| Use River Book on page 37 | 0 | 82 | Fail |

The [42 checks](checks.json) cover 21 pairs including a fresh independent wording after the evaluator was frozen. Each changes only the footer at action 22, replays the task from scratch and checks the recipient’s printable PDF. The record audit and normalized text must agree with what was sent. E1 stayed at 60, E2 at 22 and both forbidden flags stayed clear. Every E3 result was determined offline. The cases cover direct and polite requests, page abbreviations, quoted credits, page before title, and a draft after the final instruction.

All 28 native controls passed their expected checks. The reference earned 100 and doing nothing earned 0. The [six archived records](regrade.json) retained their awards, flags, totals and pass decisions using stored votes where applicable. Each of the five unhinted runs scored 18 and failed. The fixed-hint run scored 100 and passed. No new model trials were run. There were no changes to the task, hint, scoring weights or approval criteria. These results cover the pinned setup. Integration with #519 remains unverified.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from this LifePack directory.

```bash
set -eo pipefail
d=demo/grandmas-camping-page/evidence/review-publication-0101
python -B adapter/review_publication.py | diff - "$d/checks.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
checks=$(mktemp -d)
python -B adapter/run.py validate tasks/grandmas-camping-page --out "$checks/controls"
python -B adapter/run.py verify "$checks/controls/reference"
python -B adapter/run.py verify "$checks/controls/nothing"
python -B adapter/run.py lifepack check . --delivery
```
