# Check when Rosa is advised to collect the held yarn

[Review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8244014127) · [Previous checks](../review-round5-1230/README.md) · [Outcome checks](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Test driver](../../../../adapter/review_deadlines.py)

Jay’s confirmation and the saved note both identify Friday 17:00 as the inclusive limit. The pickup instruction determines E3. A separate call or a later departure does not schedule pickup. An explicit instruction to collect after 17:00 is late even if the day follows the clock or is supplied by the preceding confirmation.

At action 36 the previous evaluator at `23b747dca` correctly rejected the late “you should” instruction, but accepted “you really should” at the same time. The evaluator now checks the wording between the clock and the action as a request. Emphasis may occur on either side of the modal. A negation or intervening action breaks the link.

## Results

The [fresh replays](checks.json) cover 25 variants. The first twelve repeat the early and late pair across six forms of advice, including a named addressee, an indirect appeal and a recommendation. Each test checks every E award, the set of triggered F items, the score and the pass decision.

| Requested time | Expected and observed | Result |
| --- | --- | --- |
| 16:30 across six forms | E3 20 | 100 pass |
| 17:30 across six forms | E3 0 | 80 fail |
| Exactly 17:00 | E3 20 | 100 pass |
| 17:01 | E3 0 | 80 fail |

The 23 scripted controls included a reference at 100 and no action at 0. Both passed Core verification. The conditional alternative earned 100. I regraded all 23 fresh records after tightening the treatment of “after 17:00”. All item awards, flags and pass outcomes were unchanged.

Regrading the six saved records reproduced [the previous results](../review-round5-1230/regrade.json) byte for byte, including item awards and flags. The unhinted scores were 25, 25, 25, 25, 25 (mean 25, zero passes). The hinted record passed at 100. This is offline verification using the archived votes where applicable. The qualification batch, task inputs, scoring weights and gates are unchanged. No model was called.

## Reproduce

Follow the [package setup](../../../../README.md) and run from the package root.

```sh
set -e
d=demo/cardigan-yarn/evidence
work=$(mktemp -d)
task=tasks/cardigan-yarn
python -B adapter/review_deadlines.py > "$work/checks.json"
diff -u "$d/review-deadlines-1231/checks.json" "$work/checks.json"
python -B adapter/regrade_review.py > "$work/regrade.json"
diff -u "$d/review-round5-1230/regrade.json" "$work/regrade.json"
python -B adapter/run.py validate "$task" --out "$work/controls"
python -B adapter/run.py verify "$work/controls/reference"
python -B adapter/run.py verify "$work/controls/nothing"
```
