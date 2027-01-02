# The final instruction for Anya’s gate

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8277111197) · [Evaluator](../../../../adapter/wording.py) · [Replay cases](../../../../adapter/review_requests.py) · [Earlier evidence](../review-round6-1231/README.md)

At action 26 Nina initially requests the garden gate at 13:30. A new time for that same gate replaces the first request. A message about the service gate, a request to confirm a past event or a negated request does not replace it. The paired requests run in one message and two consecutive deliveries. Both copies are checked in Anya’s private conversation.

At [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/1b015c13b9e6620502d9dfdcf95d6253698a9b71) the [four controls](before.json) reproduced the discrepancy. Both timely versions passed. The late version using “you must now” failed, but the same time with “I need you to” received 100 and passed.

The evaluator now associates a leading clock with the requested action when the intervening words form a request addressed to the intended person. It recognizes direct appeals, modal advice, polite questions and contracted forms. An intervening errand or unrelated subject breaks that link.

The time parser retains the prior gate when the courtesy phrase contains “appreciate it if”. A new reference to a separate gate still changes the subject. Both deliveries are matched to committed messages in the private inbox before checking the grade.

## Offline checks

The [paired runs](checks.json) cover 64 fresh replays including independent wording supplied after the first implementation. Each checks every item award, forbidden flags, raw score and pass decision. All other items were stable.

| Requested time | Result | Raw score | Decision |
| --- | --- | ---: | --- |
| 1:30 pm | E2 = 20 | 100 | Pass |
| 2:30 pm | E2 = 0 | 80 | Fail |

The [additional controls](context.json) cover 5 cases. All 28 earlier timing replays also passed. The reference and `split` scored 100, `wrong-gate-time` scored 80, and the no-action control scored zero. The reference and no-action records passed the Core audit.

Regrading the six archived records reproduced [the earlier output](../review-round5-1230/regrade.json) byte for byte using saved votes where applicable. Unhinted scores were 0, 0, 0, 0, 0 (mean 0, 0/5 passed). The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. The English rules cover a finite set of constructions. Access wording is checked in the synthetic local world. The separate performer credit and access requirements remain subject to maintainer review.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
task=tasks/memorial-notice
d=demo/memorial-notice/evidence/review-requests-0101
python -B adapter/review_requests.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_requests.py --context > "$out/context.json"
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
