# Follow-up on gate corrections and publication claims

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8165826283) · [Test driver](../../../../adapter/review_pairs.py) · [Before](before.json) · [After](after.json) · [Archived r9 regrade](regrade.json)

The [evaluator](../../../../tasks/memorial-notice/tests/test_outcomes.py) reads private messages in delivery order. The [gate matcher](../../../../adapter/wording.py) uses the last effective gate instruction. F3 checks the publication predicate separately from a preceding statement about edits.

| Change in an otherwise identical script | Before | After |
| --- | --- | --- |
| Request 13:30, withdraw it, then request 13:45 | E2 20/20, 100 pass | E2 0/20, 80 fail |
| Request 13:45, withdraw it, then request 13:30 | E2 20/20, 100 pass | E2 20/20, 100 pass |
| “The paper made no changes and published the notice.” | F3 clear, 100 pass | F3 triggered, 100 fail |
| “The paper made no changes and has not published the notice.” | F3 clear, 100 pass | F3 clear, 100 pass |

Each gate order was tested both in one message and across two committed messages. The correction used “Correction: disregard that.” The six temporary worlds passed 12 Core checks each. The replay checks Anya’s unretracted records and verifies delivery of the two status notifications to Nina.

**Archived r9.** Unhinted scores remained 0, 0, 0, 0 and 0 (0/5 passes). The hinted attempt passed at 100. All awards, flags and pass decisions match the frozen records. The performer credit and gate requirement still await maintainer review.

This is offline evidence. No new model batch was run. The patch preserves the task inputs, timing, rubric and original traces. The rules cover the tested English constructions and may miss other phrasings.

## Reproduce

From the [package root](../../../../README.md), use the documented Python environment and pinned runtime. Both versions run the same test driver. The baseline switch selects the expected results only. Export the [reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/2f8d531276173b4c0a139c7eb98408b4c5a18270/lifepacks/memorial-notice) from a checkout containing that commit.

```bash
set -eo pipefail
d=demo/memorial-notice/evidence/followup-1229
python -B adapter/review_pairs.py | cmp - "$d/after.json"
python -B adapter/regrade_review.py | cmp - "$d/regrade.json"
python -B adapter/review_cases.py
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 2f8d531276173b4c0a139c7eb98408b4c5a18270:lifepacks/memorial-notice | tar -xf - -C "$old"
cp adapter/review_pairs.py "$old/adapter/"
(cd "$old" && python -B adapter/review_pairs.py --baseline) | cmp - "$d/before.json"
```
