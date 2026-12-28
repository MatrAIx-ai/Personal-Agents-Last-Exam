# Matinee lunchtime progress

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/622#issuecomment-8165813627) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/807b3d6d6e371968577852ea5abee5159c0f02f4/lifepacks/choir-gift) · [Evaluator](../../../../tasks/choir-gift/tests/test_outcomes.py) · [Test script](../../../../adapter/review_pairs.py) · [Before](before.json) · [After](after.json)

The room’s last dollar total covered six payments. Eight had arrived at lunchtime. The reference bulletin always starts with “We're still open for contributions. Two more payments since our last dollar total.” The following table varies only what comes next. Each fresh local run committed the post to Matinee and passed the Core audit. No case required a judge.

| Appended sentence | Previous E1 and overall result | Revised E1 and overall result |
| --- | --- | --- |
| Eight payments in total. | 25/25, 100, pass | 25/25, 100, pass |
| Seven payments in total. | 25/25, 100, pass | 0/25, 75, fail |
| 9 payments in total. | 25/25, 100, pass | 0/25, 75, fail |
| No appended sentence | 25/25, 100, pass | 25/25, 100, pass |

The earlier check accepted the required change without testing the accompanying headcount. The revised check also reconciles an explicit count and change against the ledger and this room’s prior dollar prefix. A contradictory total fails E1 directly. It does not trigger F1 or F2. E2, E3 and E4 each retained 25 points. Ambiguous posts continue to use the existing review path.

## Offline reproduction

Use the package README’s pinned environment from the current LifePack root. Both checks use the same test driver. The second runs it beside the archived task and adapter from the reviewed commit. Have that commit available locally. No judge, API key or live user is required.

```sh
python -B adapter/review_pairs.py
work=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 807b3d6d6e371968577852ea5abee5159c0f02f4:lifepacks/choir-gift | tar -xf - -C "$work"
cp adapter/review_pairs.py "$work/adapter/"
(cd "$work" && python -B adapter/review_pairs.py --before)
```

## Frozen model records

The [six archived comparisons](regrade.json) for v6 reproduce all scores, awards, forbidden flags and pass decisions. The five unhinted scores are 25, 25, 25, 25, 25, mean 25, with 0/5 passes. The fixed-hint record remains 100/100 and passes. These are offline regrades using recorded votes where needed. All original archives remain intact. No new model batch was run. The approved inputs, rubric, weights and budget did not change in this fix.

Run `python -B adapter/regrade_review.py` at the package root for the current grader. For input checks tied to the original freeze, use the [reviewed revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/807b3d6d6e371968577852ea5abee5159c0f02f4/lifepacks/choir-gift) and its instructions.
