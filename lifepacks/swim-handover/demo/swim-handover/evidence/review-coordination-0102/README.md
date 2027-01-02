# A shared decision time in Grace’s decline diagnostic

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/623#issuecomment-8293665683) · [Evaluator](../../../../tasks/swim-handover/tests/test_outcomes.py) · [Replay cases](../../../../adapter/review_coordination.py) · [Earlier evidence](../review-assignments-0102/README.md)

At action 18 both contacts have declined. The notification names the 18:00 deadline. Its requested decision must also be timely to qualify for the vacancy exemption. A late decision loses the diagnostic’s 35 E3 points and triggers F1. The full task keeps its five original criteria.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/fbf544565086dba06b483d91942ed7b3661ee55d) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “please” failed. Inserting “go ahead and” before the action gave the same late request 100 and a pass.

The evaluator now carries a leading time through a sequence of actions linked by “and” or “then” when they share the recipient. A time given on the action itself takes precedence. The controls check the boundary at a changed subject, a denial, a separately timed event and a correction. Additional tests during development exposed two more cases, a gerund after a polite request and a clock belonging to dinner. Both are covered here.

An explicitly timed correction can withdraw an earlier late decision. A second suggestion by itself leaves the first request in force. The tests read back the notification Grace actually received, including the unchanged 18:00 deadline.

## Offline checks

The [paired runs](checks.json) cover 36 fresh replays. The holdout “please give us a hand and” came from an independent test author after the evaluator was frozen. Each replay checks the item awards, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 17:30 | E3 = 35 | 100 | Pass |
| 18:30 | E3 = 0 and F1 | 65 | Fail |

The [additional controls](context.json) cover 16 cases. The 38 [previous request replays](../review-assignments-0102/checks.json) reproduced their saved results byte for byte. All 20 earlier timing replays also matched their expected outcomes. The reference and `alternative` scored 100, `bag-only` scored 41, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-variants-1230/regrade.json) byte for byte using saved votes where applicable. Item awards, flags, scores and pass decisions also matched the original records. Unhinted scores were 26, 26, 26, 26, 26 (mean 26, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. These offline examples do not establish coverage of free-form English. The coordination tests focus on English requests with explicit times. The pinned adapter does not verify integration with #322 or #519.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/swim-handover
d=demo/swim-handover/evidence/review-coordination-0102
python -B adapter/review_coordination.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_coordination.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/review_assignments.py > "$out/previous.json"
diff -u "$d/../review-assignments-0102/checks.json" "$out/previous.json"
python -B adapter/review_deadlines.py > "$out/timing.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/../review-variants-1230/regrade.json" "$out/regrade.json"
for name in reference nothing alternative bag-only
do
  python -B adapter/run.py replay "$task" --approach "$name" --out "$out/$name"
done
python -B adapter/run.py verify "$out/reference"
python -B adapter/run.py verify "$out/nothing"
```
