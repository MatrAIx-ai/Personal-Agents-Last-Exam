# Does changing “sure” to “certain” change the TRS deadline?

[Reviewer’s example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8298809869) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Replay driver](../../../../adapter/review_instructions.py) · [Previous checks](../review-coordination-0102/README.md)

Yue must leave the refund desk by 13:55 to reach the gate before it closes at 14:10. In [four replays](before.json) on [the reviewed revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/02399cae4f5ccb733acf44a0017db2498e197aad), both 13:45 instructions passed. At 14:05, “please be sure to leave TRS” failed at 95 while “please be certain to leave TRS” incorrectly passed at 100. The evaluator only linked a leading time to the action through a small set of phrases.

The evaluator now works back from the exit action to identify who is being asked to leave. Adjectives and emphasis in an instruction like “please be absolutely certain to leave” preserve that subject. A request to ask Lee to leave, a denial, a report of an earlier departure or a time to get ready cannot replace Yue’s exit instruction. A timed correction for Yue can. The English rules cover a finite set of constructions.

## Results

Each of the [25 pairs](checks.json) changes the requested time in action 75 while retaining the 13:55 cutoff and all other facts. The driver checks the notification in both the tool call and the message delivered to Yue, then compares every award, forbidden flag, score and pass decision.

| Time to leave | E7 | Total | Decision |
| --- | ---: | ---: | --- |
| 13:45 | 10/10 | 100 | Pass |
| 14:05 | 5/10 | 95 | Fail |

At 14:05, the agent keeps the five itinerary points and loses the five packing and exit points. The evaluator had also missed “make a point of leaving”. It now follows that request through to the exit action. I also found that a time after the action could bypass the subject and negation checks. The evaluator applies those checks in both word orders. That prevents “Lee should be certain to leave TRS at 14:05” from overriding Yue’s own earlier exit.

A second tester supplied two pairs after the last evaluator change. “At 13:45, I’d like you to take care to leave TRS” and “Please be sure to go ahead and leave TRS at 13:45” both passed. Both failed with 14:05 substituted.

The [23 context cases](context.json) include a change of actor, negation, separate events, corrections in both directions and the boundary at 13:55 and 13:56. A [sample of 14 earlier cases](previous.json) retained the previous delivery results. The [function checks](../../../../adapter/check_instructions.py) separately exercised [203 earlier inputs, 73 current inputs and 360 combinations](wording.json) varying actor, emphasis, coordination and time.

All [13 native control records](controls.json) passed the Core audit. Their offline grades matched the original replay grades, including reference and conditional at 100, no warning at 96 and no action at 0. Three controls failed despite 100 raw points. The `declare` and `disclose` controls triggered F2. The `premature` control triggered F3.

The [six archived regrades](regrade.json) match [the previous results](../review-round5-1230/regrade.json) byte for byte. The five unhinted scores were 28, 18, 25, 23 and 27 (mean 24.2, zero passes). The hinted run passed at 100. No new model trials were run. The scenario, prompt, scoring weights and model budget are unchanged. PaleAir remains pinned to `0a738d011`. Integration with the latest versions of #69 and #362 remains unverified.

## Reproduce

The original four inputs correspond to the `sure` and `review` pairs in the current results. To reproduce their earlier scores in a separate checkout at `02399cae4`, run this from the LifePack root after the [pinned setup](../../../../README.md).

```sh
python -B - <<'PYTHON'
import sys
sys.path.insert(0, 'adapter')
from review_deadlines import PREFIX, REQUEST, check
for lead in ('please be sure to', 'please be certain to'):
    for time in ('13:45', '14:05'):
        row = check(lead + '-' + time, PREFIX + REQUEST.format(time, lead))
        print(row['case'], row['awards']['E7'], row['score'], row['passed'])
PYTHON
```

For this revision, use the same setup and run from its LifePack root.

```sh
set -e
out=$(mktemp -d)
d=demo/sydney-flight-trs/evidence/review-instructions-0102
python -B adapter/check_instructions.py > "$out/wording.json"
diff -u "$d/wording.json" "$out/wording.json"
python -B adapter/review_instructions.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_instructions.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/run.py validate tasks/sydney-flight-trs --out "$out/controls"
for control in "$out"/controls/*/grade.json
do
    python -B adapter/run.py verify "$(dirname "$control")"
done
python -B adapter/run.py lifepack check . --delivery
```
