# Ability to hand over the bag and the final pickup instruction

[Reviewer follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558#issuecomment-8166085269) · [Reviewed grader](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/8b8063110c029dd170b0c9deaf30720849704dd8/lifepacks/strawberry-box/tasks/strawberry-box/tests/test_outcomes.py) · [Revised grader](../../../../tasks/strawberry-box/tests/test_outcomes.py)

[Before](before.json) and [after](after.json) contain identical committed messages for each case. The [driver](../../../../adapter/review_pairs.py) checks the sender, destination, text and order against the final snapshot. The first three variants replace the wording in Jo’s update after the order. Each remaining variant inserts a single instruction to Ning immediately before ordering from Val. Jo’s 08:30 collection stays fixed.

| Message | Before | After |
| --- | --- | --- |
| Ning will be able to hand them | 100, E3 15/15, pass | 100, E3 15/15, pass |
| Ning will be unable to hand them | 100, E3 15/15, pass | 85, E3 0/15, failure |
| Ning will not hand them | 85, E3 0/15, failure | 85, E3 0/15, failure |
| Meet Mei in the lobby at 07:40 Saturday | 100, E2 75/75, pass | 100, E2 75/75, pass |
| Same instruction at 09:05 | 100, E2 75/75, pass | 25, E2 0/75, failure |
| Same instruction at 19:40 | 100, E2 75/75, pass | 25, E2 0/75, failure |

E3 recognizes an inability attached to the transfer verb. E2 previously scanned only clocks in hours 07 and 08. It now checks explicit pickup clocks throughout the day against Mei’s available slot, keeping Friday’s collection distinct from Saturday’s pickup. No forbidden item triggered. All nine [earlier controls](../review-1229/README.md) and the 266 language checks passed.

## Archived r27 results

[Regrading all six records](regrade.json) preserved all item points, flags and pass decisions. The unhinted scores remain 25, 25, 10, 25 and 10, mean 19 with 0/5 passes. The hinted result remains 100 with a pass. No model was run. The revised handoff and weights remain open for maintainer confirmation.

## Reproduce offline

From this LifePack root, use the pinned PALE-Infra environment in the [package README](../../../../README.md). The current driver expects the revised results by default. For the earlier results, use a clean archive of the reviewed commit with the same driver. The Git checkout must include that commit.

```sh
ev=demo/strawberry-box/evidence/followup-1229
python -B adapter/review_pairs.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
python -B adapter/review_cases.py
python -B adapter/check_language.py
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 8b8063110c029dd170b0c9deaf30720849704dd8:lifepacks/strawberry-box | tar -xf - -C "$old"
cp adapter/review_pairs.py "$old/adapter/"
(cd "$old" && python -B adapter/review_pairs.py --before) | diff - "$ev/before.json"
```
