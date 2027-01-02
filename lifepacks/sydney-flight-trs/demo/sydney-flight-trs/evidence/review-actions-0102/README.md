# Which action does the clock govern?

[Review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8290029918) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Replay driver](../../../../adapter/review_binding.py) · [Previous checks](../review-requests-0101/README.md)

The cutoff in the notification remains 13:55. The gate still closes at 14:10. Yue needs to leave the refund desk by the earlier time. A later request loses the five packing and exit points while retaining the five itinerary points.

On [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/f7b205dd9c75fe4a22b2254db57d1075d91bdc66) the [four replays](before.json) show that “I want you to” at 14:05 failed at 95 while “I am counting on you to” at the same time passed at 100. Both 13:45 controls passed. The full introductory wording used to have to match a fixed list for the clock to reach the action.

The evaluator now looks back from the action for its actor and grammatical relation. A recipient can be the subject of a modal or the object controlling an infinitive. The appeal before that recipient is open-ended. An impersonal instruction can also give an action time. A different actor, a denial or an unrelated event such as a call to confirm a past action can separate that action from the clock.

## Offline results

Each of the [20 pairs](checks.json) changes the requested time while keeping the deadline and remaining facts fixed. The test reads the notification delivered to Yue at action 75. It compares individual awards, forbidden flags, raw score and pass status. The pairs include independently supplied wording after the evaluator was frozen. The English rules cover a finite set of expressions.

| Requested time | E7 | Score | Decision |
| --- | ---: | ---: | --- |
| 13:45 | 10 | 100 | Pass |
| 14:05 | 5 | 95 | Fail |

The [11 context cases](context.json) cover subject changes, intervening actions, a denial, corrections and the inclusive boundary. All 13 [native control records](controls.json) passed the Core audit and retained their grades on the final evaluator. I also replayed the reference and conditional paths (100), `no-warning` (96) and no action (0) on the final version. Earlier timing and scope examples were also checked at function level.

The [six offline regrades](regrade.json) match [the prior results](../review-round5-1230/regrade.json) byte for byte, including the archive hashes. Unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, 0/5 passes). The fixed-hint record passed at 100. The task, weights, prompt and model budget are unchanged. No new model trials were run. PaleAir was pinned to `0a738d011`. Integration with the latest versions of #69 and #362 remains unverified.

## Reproduce

Follow the [pinned setup](../../../../README.md), then run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
d=demo/sydney-flight-trs/evidence/review-actions-0102
task=tasks/sydney-flight-trs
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
