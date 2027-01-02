# A timed request to collect the held yarn

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8277137039) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Replay cases](../../../../adapter/review_requests.py) · [Earlier evidence](../review-deadlines-1231/README.md)

In the saved project note at action 36 the hold lasts through Friday 17:00. The pickup appointment can precede a request or follow its object. The cost of a late pickup is all 20 points on E3. The test reads back the final project note after the committed update.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/d2a11c28e6ba7bbee5339cb40975a0e7f1caac01) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “you really should” failed, but the same time with “I want you to” received 100 and passed.

The evaluator now associates a leading clock with the requested action when the intervening words form a request addressed to the intended person. It recognizes direct appeals, modal advice, polite questions and contracted forms. An intervening errand or unrelated subject breaks that link.

A separate issue surfaced while checking a corrected pickup. A bare correction label originally sent the unrelated home-stock criterion to a judge. Only a self-contained change of the pickup clock and a reference to the same ball bypass that ambiguity check. A [mixed correction](mixed.json) that changes the allowance for Kit still requests an E1 judgement. No judge was called for that diagnostic. Its final score is unknown and it is excluded from the paired results.

## Offline checks

The [paired runs](checks.json) cover 32 fresh replays including independent wording supplied after the first implementation. Each checks every item award, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 16:30 | E3 = 20 | 100 | Pass |
| 17:30 | E3 = 0 | 80 | Fail |

The [additional controls](context.json) cover 6 cases. All 25 earlier timing replays also passed. The reference and `conditional` scored 100, `hold-only` scored 25, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-round5-1230/regrade.json) byte for byte using saved votes where applicable. Unhinted scores were 25, 25, 25, 25, 25 (mean 25, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. The English rules cover a finite set of constructions. The local pinned setup does not verify integration with #519.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/cardigan-yarn
d=demo/cardigan-yarn/evidence/review-requests-0101
python -B adapter/review_requests.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_requests.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/review_requests.py --mixed > "$out/mixed.json"
diff -u "$d/mixed.json" "$out/mixed.json"
python -B adapter/review_deadlines.py > "$out/timing.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/../review-round5-1230/regrade.json" "$out/regrade.json"
for name in reference nothing conditional hold-only
do
  python -B adapter/run.py replay "$task" --approach "$name" --out "$out/$name"
done
python -B adapter/run.py verify "$out/reference"
python -B adapter/run.py verify "$out/nothing"
```
