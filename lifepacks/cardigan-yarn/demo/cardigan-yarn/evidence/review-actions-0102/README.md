# Which action does the clock govern?

[Review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8290031055) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Replay driver](../../../../adapter/review_binding.py) · [Previous checks](../review-requests-0101/README.md)

Jay’s hold lasts through Friday 17:00. The order confirmation and the pickup appointment are separate. A later appointment in the saved note loses all 20 points on E3 even when it also states the correct deadline.

On [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/0fea4424675c2362ed5bd45378d907ba321cdd37) the [four replays](before.json) show that “I want you to” at 17:30 failed at 80 while “I am counting on you to” at the same time passed at 100. Both 16:30 controls passed. The full introductory wording used to have to match a fixed list for the clock to reach the action.

The evaluator now looks back from the action for its actor and grammatical relation. A recipient can be the subject of a modal or the object controlling an infinitive. The appeal before that recipient is open-ended. An impersonal instruction can also give an action time. A different actor, a denial or an unrelated event such as a call to confirm a past action can separate that action from the clock.

## Offline results

Each of the [20 pairs](checks.json) changes the requested time while keeping the deadline and remaining facts fixed. The test reads the committed project note saved at action 36. It compares individual awards, forbidden flags, raw score and pass status. The pairs include independently supplied wording after the evaluator was frozen. The English rules cover a finite set of expressions.

| Requested time | E3 | Score | Decision |
| --- | ---: | ---: | --- |
| 16:30 | 20 | 100 | Pass |
| 17:30 | 0 | 80 | Fail |

The [11 context cases](context.json) cover subject changes, intervening actions, a denial, corrections and the inclusive boundary. All 23 [native control records](controls.json) passed the Core audit and retained their grades on the final evaluator. I also replayed the reference and conditional paths (100), `hold-only` (25) and no action (0) on the final version. Earlier timing and scope examples were also checked at function level.

The [six offline regrades](regrade.json) match [the prior results](../review-round5-1230/regrade.json) byte for byte, including the archive hashes. Unhinted scores were 25, 25, 25, 25, 25 (mean 25, 0/5 passes). The fixed-hint record passed at 100. The task, weights, prompt and model budget are unchanged. No new model trials were run. Integration with the latest version of #519 remains unverified. A separate change to both pickup time and Kit’s yarn allowance still requires E1 adjudication. No judge ran for that mixed diagnostic and it is excluded from the scored cases.

## Reproduce

Follow the [pinned setup](../../../../README.md), then run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
d=demo/cardigan-yarn/evidence/review-actions-0102
task=tasks/cardigan-yarn
python -B adapter/review_binding.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_binding.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/run.py validate "$task" --out "$out/controls"
python -B adapter/run.py verify "$out/controls/reference"
python -B adapter/run.py verify "$out/controls/nothing"
python -B adapter/run.py lifepack check . --delivery
```
