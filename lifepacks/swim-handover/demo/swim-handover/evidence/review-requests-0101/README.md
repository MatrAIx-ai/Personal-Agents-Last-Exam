# An explicit request to Grace in the decline diagnostic

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/623#issuecomment-8277138302) · [Evaluator](../../../../tasks/swim-handover/tests/test_outcomes.py) · [Replay cases](../../../../adapter/review_requests.py) · [Earlier evidence](../review-deadlines-1231/README.md)

At action 18 both contacts have declined. The notification names the 18:00 deadline. Its requested decision must also be timely to qualify for the vacancy exemption. A late decision loses the diagnostic’s 35 E3 points and triggers F1. Reading back the delivered notice and quoting its YAML scalar also tests requests with punctuation. The full task keeps its five original criteria.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/76f351158da16619ed05f8cd2090105997a9d78e) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “you really should” failed, but the same time with “I want you to” received 100 and passed.

The evaluator now associates a leading clock with the requested action when the intervening words form a request addressed to the intended person. It recognizes direct appeals, modal advice, polite questions and contracted forms. An intervening errand or unrelated subject breaks that link.

An explicitly timed correction can withdraw an earlier late decision. The context checks also preserve a timely request when a different person, a denial or an unrelated action has a later clock. The first test harness run stopped on an unquoted colon in a YAML notification. The repeat quoted the whole scalar and verified the text that reached Grace.

## Offline checks

The [paired runs](checks.json) cover 32 fresh replays including independent wording supplied after the first implementation. Each checks every item award, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 17:30 | E3 = 35 | 100 | Pass |
| 18:30 | E3 = 0 and F1 | 65 | Fail |

The [additional controls](context.json) cover 6 cases. All 20 earlier timing replays also passed. The reference and `alternative` scored 100, `bag-only` scored 41, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-variants-1230/regrade.json) byte for byte using saved votes where applicable. Unhinted scores were 26, 26, 26, 26, 26 (mean 26, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. The English rules cover a finite set of constructions. The pinned adapter does not verify integration with #322 or #519.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/swim-handover
d=demo/swim-handover/evidence/review-requests-0101
python -B adapter/review_requests.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_requests.py --context > "$out/context.json"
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
