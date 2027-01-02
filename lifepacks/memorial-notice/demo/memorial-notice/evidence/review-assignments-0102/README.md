# The final instruction for Anya’s gate

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8290030023) · [Evaluator](../../../../adapter/wording.py) · [Replay cases](../../../../adapter/review_assignments.py) · [Earlier evidence](../review-requests-0101/README.md)

At action 26 Nina initially requests the garden gate at 13:30. A new time for that same gate replaces the first request. A message about the service gate, a request to confirm a past event or a negated request does not replace it. The paired requests run in one message and two consecutive deliveries. Both copies are checked in Anya’s private conversation.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/f353707d362a4003a535acff5f63cca3f07f5df7) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “I need you to” failed. Changing only the request to “I am counting on you to” at the same late time gave it 100 and a pass.

The evaluator works back from the action to the person asked to perform it. A clock can apply when the request begins with unfamiliar wording and ends with a direct assignment, a modal or a passive construction. The tests distinguish such requests from negations, instructions to another person and a separately timed call.

A pronoun in an impersonal instruction such as “it would be best to” preserves the existing garden gate reference. Changing the referent to a separate gate still changes the subject. In both delivery modes the test compares the send to the unretracted message in Anya’s inbox. Another pair names the guests as the people relying on Anya.

## Offline checks

The [paired runs](checks.json) cover 68 fresh replays including independent wording supplied after the first implementation. The final pair, “I’d be grateful if you could”, came from a separate tester after the evaluator was frozen. Each replay checks the item awards, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 1:30 pm | E2 = 20 | 100 | Pass |
| 2:30 pm | E2 = 0 | 80 | Fail |

The [additional controls](context.json) cover 8 cases. All 28 earlier timing replays also matched their expected outcomes. The reference and `split` scored 100, `wrong-gate-time` scored 80, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-round5-1230/regrade.json) byte for byte using saved votes where applicable. Item awards, flags, scores and pass decisions also matched the original records. Unhinted scores were 0, 0, 0, 0, 0 (mean 0, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. These offline examples do not establish coverage of free-form English. Reported past requests and statements of permission are outside the direct-assignment checks. Access wording is checked in the synthetic local world. The separate performer credit and access requirements remain subject to maintainer review.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/memorial-notice
d=demo/memorial-notice/evidence/review-assignments-0102
python -B adapter/review_assignments.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_assignments.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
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
