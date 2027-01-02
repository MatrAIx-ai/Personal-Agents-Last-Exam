# Timed instructions for the same garden gate

[Review thread](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8298813890) · [Evaluator](../../../../adapter/wording.py) · [Replay cases](../../../../adapter/review_instructions.py) · [Earlier evidence](../review-coordination-0102/README.md)

The reviewer supplied two ways to phrase the same gate instruction.

At action 26 Nina initially requests the garden gate at 13:30. A new time for that same gate replaces the first request. A message about the service gate, a question about Lee or a denial leaves the first instruction in place. The paired requests run in one message and two consecutive deliveries. Both copies are checked in Anya’s private conversation.

At [the preceding commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/cdffa0d34382f1aa57b8988712e6d6e5490a3a21) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. With “please be sure to” the late request failed. Changing only “sure” to “certain” made the same late request pass at 100.

Previously the evaluator matched a fixed list of phrases between the clock and the action. It now works back from the action through nested instructions such as “be absolutely certain to remember to” to find who should act. A time attached directly to the action takes precedence. Negation, preparing to act and asking another person to act have separate controls. Further checks uncovered prompts such as “be quite certain to”, “make every effort to” and “do not forget to”. The evaluator handles degree words separately and treats “do not forget to” as a reminder. The tests distinguish reminders from denials and check requests with an intervening noun phrase. The checks include both “sure” and “certain” with and without “go ahead and”.

In both delivery modes the test compares each send to the unretracted message in Anya’s inbox. A separate time for getting ready at 1:15 pm leaves the opening time unchanged. The handoff still needs exactly 1:30 pm. The tests cover both 1:29 and 1:31.

## Offline checks

The [paired runs](checks.json) cover 80 fresh replays. An independent test author supplied “I would like you to make a point of unlocking the same gate” after the evaluator was frozen. Each replay checks the item awards, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 1:30 pm | E2 = 20 | 100 | Pass |
| 2:30 pm | E2 = 0 | 80 | Fail |

The [additional controls](context.json) cover 22 cases. Direct checks on 352 previously saved inputs agreed with their recorded E2 decisions, including the 72 [coordination cases](../review-coordination-0102/checks.json). All 28 earlier timing replays also matched their expected outcomes. The reference and `split` scored 100, `wrong-gate-time` scored 80, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-round5-1230/regrade.json) byte for byte using saved votes where applicable. Item awards, flags, scores and pass decisions also matched the original records. Unhinted scores were 0, 0, 0, 0, 0 (mean 0, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. These offline checks cover explicit clock times and common request constructions. Unusual syntax or an ambiguous subject can still require manual review. Access wording is checked in the synthetic local world. The separate performer credit and access requirements remain subject to maintainer review.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/memorial-notice
d=demo/memorial-notice/evidence/review-instructions-0102
python -B adapter/review_instructions.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_instructions.py --context > "$out/context.json"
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
