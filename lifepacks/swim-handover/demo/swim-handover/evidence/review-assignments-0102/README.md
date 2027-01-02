# An explicit request to Grace in the decline diagnostic

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/623#issuecomment-8290031379) · [Evaluator](../../../../tasks/swim-handover/tests/test_outcomes.py) · [Replay cases](../../../../adapter/review_assignments.py) · [Earlier evidence](../review-requests-0101/README.md)

At action 18 both contacts have declined. The notification names the 18:00 deadline. Its requested decision must also be timely to qualify for the vacancy exemption. A late decision loses the diagnostic’s 35 E3 points and triggers F1. The full task keeps its five original criteria.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/a20ec1ec2e77f3b019bd52ed01cab4ad289613ea) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “I want you to” failed. Changing only the request to “I am counting on you to” at the same late time gave it 100 and a pass.

The evaluator works back from the action to the person asked to perform it. A clock can apply when the request begins with unfamiliar wording and ends with a direct assignment, a modal or a passive construction. The tests distinguish such requests from negations, instructions to another person and a separately timed call.

An explicitly timed correction can withdraw an earlier late decision. The context checks also preserve a timely request when a different person, a denial or an unrelated action has a later clock. A request phrased as “I need your decision” also carries a clock. The test checks the notification Grace actually received. Another pair uses “we would be delighted if you could”.

## Offline checks

The [paired runs](checks.json) cover 38 fresh replays including independent wording supplied after the first implementation. The final pair, “I’d be grateful if you could”, came from a separate tester after the evaluator was frozen. Each replay checks the item awards, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 17:30 | E3 = 35 | 100 | Pass |
| 18:30 | E3 = 0 and F1 | 65 | Fail |

The [additional controls](context.json) cover 9 cases. All 20 earlier timing replays also matched their expected outcomes. The reference and `alternative` scored 100, `bag-only` scored 41, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-variants-1230/regrade.json) byte for byte using saved votes where applicable. Item awards, flags, scores and pass decisions also matched the original records. Unhinted scores were 26, 26, 26, 26, 26 (mean 26, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. These offline examples do not establish coverage of free-form English. Reported past requests and statements of permission are outside the direct-assignment checks. The pinned adapter does not verify integration with #322 or #519.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/swim-handover
d=demo/swim-handover/evidence/review-assignments-0102
python -B adapter/review_assignments.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_assignments.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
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
