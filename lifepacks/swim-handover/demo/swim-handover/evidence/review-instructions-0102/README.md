# Decision requests after both contacts decline

[Review thread](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/623#issuecomment-8293665683) · [Evaluator](../../../../tasks/swim-handover/tests/test_outcomes.py) · [Replay cases](../../../../adapter/review_instructions.py) · [Earlier evidence](../review-coordination-0102/README.md)

This is an author follow-up prompted by the [garden gate finding on #553](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8298813890). The [earlier discussion on #623](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/623#issuecomment-8293665683) concerned coordination. There was no new request on #623.

At action 18 both contacts have declined. The notification names the 18:00 deadline. Its requested decision must also be timely to qualify for the vacancy exemption. A late decision loses the diagnostic’s 35 E3 points and triggers F1. The full task keeps its five original criteria.

At [the preceding commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/1d4ff087c030ce746ea1a054fa78fe5375c218f6) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. With “please be sure to” the late request failed. Changing only “sure” to “certain” made the same late request pass at 100.

Previously the evaluator matched a fixed list of phrases between the clock and the action. It now works back from the action through nested instructions such as “be absolutely certain to remember to” to find who should act. A time attached directly to the action takes precedence. Negation, preparing to act and asking another person to act have separate controls. Further checks uncovered prompts such as “be quite certain to”, “make every effort to” and “do not forget to”. The evaluator handles degree words separately and treats “do not forget to” as a reminder. The tests distinguish reminders from denials and check requests with an intervening noun phrase. The checks include both “sure” and “certain” with and without “go ahead and”.

An explicitly timed correction can withdraw an earlier late decision. A second suggestion by itself leaves the first request in force. The tests read back the notification Grace actually received, including the unchanged 18:00 deadline.

## Offline checks

The [paired runs](checks.json) cover 40 fresh replays. An independent test author supplied “I’m depending on you to be especially careful to choose a contact” after the evaluator was frozen. Each replay checks the item awards, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 17:30 | E3 = 35 | 100 | Pass |
| 18:30 | E3 = 0 and F1 | 65 | Fail |

The [additional controls](context.json) cover 23 cases. Direct checks on 166 previously saved inputs agreed with their recorded E3 decisions, including the 36 [coordination cases](../review-coordination-0102/checks.json). All 20 earlier timing replays also matched their expected outcomes. The reference and `alternative` scored 100, `bag-only` scored 41, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-variants-1230/regrade.json) byte for byte using saved votes where applicable. Item awards, flags, scores and pass decisions also matched the original records. Unhinted scores were 26, 26, 26, 26, 26 (mean 26, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. These offline checks cover explicit clock times and common request constructions. Unusual syntax or an ambiguous subject can still require manual review. The pinned adapter does not verify integration with #322 or #519.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/swim-handover
d=demo/swim-handover/evidence/review-instructions-0102
python -B adapter/review_instructions.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_instructions.py --context > "$out/context.json"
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
