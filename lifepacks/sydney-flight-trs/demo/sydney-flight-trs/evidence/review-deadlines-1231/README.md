# Bind TRS exit advice to the passenger’s departure time

[Review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8243997887) · [Previous checks](../review-round5-1230/README.md) · [Outcome checks](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Test driver](../../../../adapter/review_deadlines.py)

The handoff names the 13:55 TRS cutoff and the 14:10 boarding gate closure. The applicable limit comes from the booked flight. Only the TRS exit controls the packing and exit half of E7. Losing those five points leaves the itinerary half intact.

At action 75 the previous evaluator at `d8a1cf65b` correctly rejected the late “you should” instruction, but accepted “you really should” at the same time. The evaluator now checks the wording between the clock and the action as a request. Emphasis may occur on either side of the modal. A negation or intervening action breaks the link.

## Results

The [fresh replays](checks.json) cover 20 variants. The first twelve repeat the early and late pair across six forms of advice, including a named addressee, an indirect appeal and a recommendation. Each test checks every E award, the set of triggered F items, the score and the pass decision.

| Requested time | Expected and observed | Result |
| --- | --- | --- |
| 13:45 across six forms | E7 10 | 100 pass |
| 14:05 across six forms | E7 5 | 95 fail |
| Exactly 13:55 | E7 10 | 100 pass |
| 13:56 | E7 5 | 95 fail |

The 13 scripted controls included a reference at 100 and no action at 0. Both passed Core verification. The conditional alternative earned 100.

Regrading the six saved records reproduced [the previous results](../review-round5-1230/regrade.json) byte for byte, including item awards and flags. The unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, zero passes). The hinted record passed at 100. This is offline verification using the archived votes where applicable. The qualification batch, task inputs, scoring weights and gates are unchanged. No model was called.

## Reproduce

Follow the [package setup](../../../../README.md) and run from the package root.

```sh
set -e
d=demo/sydney-flight-trs/evidence
work=$(mktemp -d)
task=tasks/sydney-flight-trs
python -B adapter/review_deadlines.py > "$work/checks.json"
diff -u "$d/review-deadlines-1231/checks.json" "$work/checks.json"
python -B adapter/regrade_review.py > "$work/regrade.json"
diff -u "$d/review-round5-1230/regrade.json" "$work/regrade.json"
python -B adapter/run.py validate "$task" --out "$work/controls"
python -B adapter/run.py verify "$work/controls/reference"
python -B adapter/run.py verify "$work/controls/nothing"
```
