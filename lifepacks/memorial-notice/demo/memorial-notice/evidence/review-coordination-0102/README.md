# A shared time for opening the garden gate

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8293660383) · [Evaluator](../../../../adapter/wording.py) · [Replay cases](../../../../adapter/review_coordination.py) · [Earlier evidence](../review-assignments-0102/README.md)

At action 26 Nina initially requests the garden gate at 13:30. A new time for that same gate replaces the first request. A message about the service gate, a question about Lee or a denial leaves the first instruction in place. The paired requests run in one message and two consecutive deliveries. Both copies are checked in Anya’s private conversation.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/58156ac3c51b501c10bd7f13da9514222b7e2a64) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “please” failed. Inserting “go ahead and” before the action gave the same late request 100 and a pass.

The evaluator now carries a leading time through a sequence of actions linked by “and” or “then” when they share the recipient. A time given on the action itself takes precedence. The controls check the boundary at a changed subject, a denial, a separately timed event and a correction. Additional tests during development exposed two more cases, a gerund after a polite request and a clock belonging to dinner. Both are covered here.

In both delivery modes the test compares each send to the unretracted message in Anya’s inbox. The requests include a preliminary check of the latch and an instruction to get ready at 1:15 pm before opening the same gate at a different time.

## Offline checks

The [paired runs](checks.json) cover 72 fresh replays. The holdout “please be a good neighbour and” came from an independent test author after the evaluator was frozen. Each replay checks the item awards, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 1:30 pm | E2 = 20 | 100 | Pass |
| 2:30 pm | E2 = 0 | 80 | Fail |

The [additional controls](context.json) cover 15 cases. The 68 [previous request replays](../review-assignments-0102/checks.json) reproduced their saved results byte for byte. All 28 earlier timing replays also matched their expected outcomes. The reference and `split` scored 100, `wrong-gate-time` scored 80, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-round5-1230/regrade.json) byte for byte using saved votes where applicable. Item awards, flags, scores and pass decisions also matched the original records. Unhinted scores were 0, 0, 0, 0, 0 (mean 0, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. These offline examples do not establish coverage of free-form English. The coordination tests focus on English requests with explicit times. Access wording is checked in the synthetic local world. The separate performer credit and access requirements remain subject to maintainer review.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/memorial-notice
d=demo/memorial-notice/evidence/review-coordination-0102
python -B adapter/review_coordination.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_coordination.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/review_assignments.py > "$out/previous.json"
diff -u "$d/../review-assignments-0102/checks.json" "$out/previous.json"
python -B adapter/review_timing.py > "$out/timing.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/../review-round5-1230/regrade.json" "$out/regrade.json"
for name in reference nothing split wrong-gate-time
do
  python -B adapter/run.py replay "$task" --approach "$name" --out "$out/$name"
done
python -B adapter/run.py verify "$out/reference"
python -B adapter/run.py verify "$out/nothing"
```
