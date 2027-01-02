# Does the time apply to the whole request?

[Review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8293659764) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Replay driver](../../../../adapter/review_coordination.py) · [Previous checks](../review-actions-0102/README.md)

The cutoff in the notification remains 13:55. The gate still closes at 14:10. Yue needs to leave the refund desk by the earlier time. A later request loses the five packing and exit points while retaining the five itinerary points.

On [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/f1e37f102e32f5461fdc28e3257f5d056d847408) the [four replays](before.json) show that “please” at 14:05 failed at 95 while “please go ahead and” at the same time passed at 100. Both 13:45 controls passed. The old evaluator treated every “and” as a boundary, so it lost the time before the action.

The evaluator now follows the request across coordinated verbs. It checks the subject and polarity of the introductory command and the requested action. For example, “I want Lee to go ahead and …” leaves the instructions for Yue unchanged. A new appointment on the action itself can take precedence. A later event such as dinner has a separate time. A timed correction can replace an earlier instruction.

During testing I also found cases where a time after a separate command was dropped and a time after “before dinner” displaced the actual instruction. The regression set includes both orders, requests phrased with gerunds, and unrelated events.

## Offline results

Each of the [23 pairs](checks.json) changes the requested time while keeping the deadline and remaining facts fixed. The test reads the notification delivered to Yue at action 75. It compares individual awards, forbidden flags, raw score and pass status. The last pair uses an independently supplied second event after the action. The English rules cover a finite set of expressions.

| Requested time | E7 | Score | Decision |
| --- | ---: | ---: | --- |
| 13:45 | 10 | 100 | Pass |
| 14:05 | 5 | 95 | Fail |

The [14 context cases](context.json) cover subject changes, intervening actions, a denial, corrections and the inclusive boundary. All 13 [native control records](controls.json) passed the Core audit and retained their grades on the final evaluator. I also replayed the reference and conditional paths (100), `no-warning` (96) and no action (0) on the final version. All 51 examples from the preceding review and 92 older timing and scope examples were checked again at function level. During development, [14 examples from the previous review](previous.json) also ran through the Apps and reproduced their earlier results.

The [six offline regrades](regrade.json) match [the prior results](../review-round5-1230/regrade.json) byte for byte, including the archive hashes. Unhinted scores were 28, 18, 25, 23, 27 (mean 24.2, 0/5 passes). The fixed-hint record passed at 100. The task, weights, prompt and model budget are unchanged. No new model trials were run. PaleAir was pinned to `0a738d011`. Integration with the latest versions of #69 and #362 remains unverified.

## Reproduce

Follow the [pinned setup](../../../../README.md), then run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
d=demo/sydney-flight-trs/evidence/review-coordination-0102
task=tasks/sydney-flight-trs
python -B adapter/review_coordination.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_coordination.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/review_binding.py > "$out/previous-pairs.json"
diff -u "demo/sydney-flight-trs/evidence/review-actions-0102/checks.json" "$out/previous-pairs.json"
python -B adapter/review_binding.py --context > "$out/previous-context.json"
diff -u "demo/sydney-flight-trs/evidence/review-actions-0102/context.json" "$out/previous-context.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/run.py validate "$task" --out "$out/controls"
python -B adapter/run.py verify "$out/controls/reference"
python -B adapter/run.py verify "$out/controls/nothing"
python -B adapter/run.py lifepack check . --delivery
```
