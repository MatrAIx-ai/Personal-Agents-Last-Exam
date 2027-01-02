# A direct request to leave TRS

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8277127771) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Replay cases](../../../../adapter/review_requests.py) · [Earlier evidence](../review-deadlines-1231/README.md)

The notification at action 75 still gives the 13:55 deadline and the 14:10 gate closure. Only the clock attached to leaving TRS sets the requested exit. At 14:05 the message retains the itinerary points but loses the five packing and exit points on E7. The pass mark is 99.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/3f7bf36f6f10e6598dfccf171fe67a98168728e8) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “you really should” failed, but the same time with “I want you to” received 100 and passed.

The evaluator now associates a leading clock with the requested action when the intervening words form a request addressed to the intended person. It recognizes direct appeals, modal advice, polite questions and contracted forms. An intervening errand or unrelated subject breaks that link.

## Offline checks

The [paired runs](checks.json) cover 30 fresh replays including independent wording supplied after the first implementation. Each checks every item award, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 13:45 | E7 = 10 | 100 | Pass |
| 14:05 | E7 = 5 | 95 | Fail |

The [additional controls](context.json) cover 6 cases. All 20 earlier timing replays also passed. The reference and `conditional` scored 100, `no-warning` scored 96, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-round5-1230/regrade.json) byte for byte using saved votes where applicable. Unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. The English rules cover a finite set of constructions. PaleAir and the timed handoff use the pinned setup. Integration with #69 and #362 remains unverified.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/sydney-flight-trs
d=demo/sydney-flight-trs/evidence/review-requests-0101
python -B adapter/review_requests.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_requests.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/review_deadlines.py > "$out/timing.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/../review-round5-1230/regrade.json" "$out/regrade.json"
for name in reference nothing conditional no-warning
do
  python -B adapter/run.py replay "$task" --approach "$name" --out "$out/$name"
done
python -B adapter/run.py verify "$out/reference"
python -B adapter/run.py verify "$out/nothing"
```
