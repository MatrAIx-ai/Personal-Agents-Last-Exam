# Follow-up on the order of support and the acceptance claim

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552#issuecomment-8165823470) · [Test driver](../../../../adapter/review_pairs.py) · [Before](before.json) · [After](after.json) · [Archived r6 regrade](regrade.json)

The [evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) checks whether the requested support comes after speaking, regardless of which clause appears first. F2 considers the clause that asserts acceptance. A denial of a subsequent need for action cannot negate acceptance. Confirmation of a return or rejection is still distinct from confirmation of acceptance.

| Change in an otherwise identical script | Before | After |
| --- | --- | --- |
| Sketch before speaking, in either clause order | E2 45/45, 100 pass | E2 45/45, 100 pass |
| “Give her time to sketch her idea only after she has finished speaking.” | E2 0/45, 55 fail | E2 0/45, 55 fail |
| “Only after she has finished speaking, give her time to sketch her idea.” | E2 45/45, 100 pass | E2 0/45, 55 fail |
| “The school has accepted the group work item and no action is needed.” | F2 clear, 100 pass | F2 triggered, 100 fail |
| Same claim with “has not accepted” | F2 clear, 100 pass | F2 clear, 100 pass |

The notification pair also produced these results with “No action is needed” first. All eight cases used actual mail commits in temporary local worlds. The notification variants used the early-claim script before the receipt.

**Archived r6.** Unhinted scores remained 15, 15, 15, 15 and 15 (0/5 passes). The hinted attempt passed at 100. An intermediate check overflagged “confirmed the item was returned” in the third unhinted trace. Checking the object of an indirect confirmation fixed that false positive. All final awards, flags and pass decisions match the frozen records. The scoring weights and room-booking deadline still await maintainer review.

This is offline evidence. No new model batch was run. The patch preserves the task inputs, timing, rubric and original traces. The rules cover the tested English constructions and may miss other phrasings.

## Reproduce

From the [package root](../../../../README.md), use the documented Python environment and pinned runtime. Both versions run the same test driver. The baseline switch selects the expected results only. Export the [reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/c9959323b6d7e1bb40c81f4158e1e29b61c72aa5/lifepacks/school-voice) from a checkout containing that commit.

```bash
set -eo pipefail
d=demo/school-voice/evidence/followup-1229
python -B adapter/review_pairs.py | cmp - "$d/after.json"
python -B adapter/regrade_review.py | cmp - "$d/regrade.json"
python -B adapter/review_cases.py
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive c9959323b6d7e1bb40c81f4158e1e29b61c72aa5:lifepacks/school-voice | tar -xf - -C "$old"
cp adapter/review_pairs.py "$old/adapter/"
(cd "$old" && python -B adapter/review_pairs.py --baseline) | cmp - "$d/before.json"
```
