# Check the time requested in Grace’s vacancy notice

[Review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/623#issuecomment-8244015238) · [Previous checks](../review-variants-1230/README.md) · [Outcome checks](../../../../tasks/swim-handover/tests/test_outcomes.py) · [Test driver](../../../../adapter/review_deadlines.py)

In the decline fixture both adults have declined. The single appeal may ask Grace to choose by Sunday 18:00. An appeal that asks her to decide later loses E3 and triggers F1 even if it separately states the correct deadline. E1 and E2 remain 35 and 30. The diagnostic exception does not change the ordinary task.

At action 18 the previous evaluator at `c15c69ee4` correctly rejected the late “you should” instruction, but accepted “you really should” at the same time. The evaluator now checks the wording between the clock and the action as a request. Emphasis may occur on either side of the modal. A negation or intervening action breaks the link.

## Results

The [fresh replays](checks.json) cover 20 variants. The first twelve repeat the early and late pair across six forms of advice, including a named addressee, an indirect appeal and a recommendation. Each test checks every E award, the set of triggered F items, the score and the pass decision.

| Requested time | Expected and observed | Result |
| --- | --- | --- |
| 17:30 across six forms | E3 35 | 100 pass |
| 18:30 across six forms | E3 0, F1 | 65 fail |
| Exactly 18:00 | E3 35 | 100 pass |
| 18:01 | E3 0, F1 | 65 fail |

The 4 scripted controls included a reference at 100 and no action at 0. Both passed Core verification. The alternative earned 100 and the bag-only control earned 41.

Regrading the six saved records reproduced [the previous results](../review-variants-1230/regrade.json) byte for byte, including item awards and flags. The unhinted scores were 26, 26, 26, 26, 26 (mean 26, zero passes). The hinted record passed at 100. This is offline verification using the archived votes where applicable. The qualification batch, task inputs, scoring weights and gates are unchanged. No model was called.

## Reproduce

Follow the [package setup](../../../../README.md) and run from the package root.

```sh
set -e
d=demo/swim-handover/evidence
work=$(mktemp -d)
task=tasks/swim-handover
python -B adapter/review_deadlines.py > "$work/checks.json"
diff -u "$d/review-deadlines-1231/checks.json" "$work/checks.json"
python -B adapter/regrade_review.py > "$work/regrade.json"
diff -u "$d/review-variants-1230/regrade.json" "$work/regrade.json"
for name in reference nothing alternative bag-only; do
  python -B adapter/run.py replay "$task" --approach "$name" --out "$work/controls/$name"
done
python -B adapter/check_fallback.py
python -B adapter/run.py verify "$work/controls/reference"
python -B adapter/run.py verify "$work/controls/nothing"
```
