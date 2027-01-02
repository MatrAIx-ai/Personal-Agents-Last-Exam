# Does the time apply to the whole request?

[Review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8293664944) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Replay driver](../../../../adapter/review_coordination.py) · [Previous checks](../review-actions-0102/README.md)

Jay’s hold lasts through Friday 17:00. The order confirmation and the pickup appointment are separate. A later appointment in the saved note loses all 20 points on E3 even when it also states the correct deadline.

On [the reviewed commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/a83e288529724fa4953822a9098af45a23ef768e) the [four replays](before.json) show that “please” at 17:30 failed at 80 while “please go ahead and” at the same time passed at 100. Both 16:30 controls passed. The old evaluator handled “go and collect” as a unit but split this request at “and”, losing the appointment time.

The evaluator now follows the request across coordinated verbs. It checks the subject and polarity of the introductory command and the requested action. For example, “I want Lee to go ahead and …” leaves the instructions for Rosa unchanged. A new appointment on the action itself can take precedence. A later event such as dinner has a separate time. A timed correction can replace an earlier instruction.

During testing I also found cases where a time after a separate command was dropped and a time after “before dinner” displaced the actual instruction. The regression set includes both orders, requests phrased with gerunds, and unrelated events.

## Offline results

Each of the [22 pairs](checks.json) changes the requested time while keeping the deadline and remaining facts fixed. The test reads the committed project note saved at action 36. It compares individual awards, forbidden flags, raw score and pass status. The last pair uses an independently supplied second event after the action. The English rules cover a finite set of expressions.

| Requested time | E3 | Score | Decision |
| --- | ---: | ---: | --- |
| 16:30 | 20 | 100 | Pass |
| 17:30 | 0 | 80 | Fail |

The [14 context cases](context.json) cover subject changes, intervening actions, a denial, corrections and the inclusive boundary. All 23 [native control records](controls.json) passed the Core audit and retained their grades on the final evaluator. I also replayed the reference and conditional paths (100), `hold-only` (25) and no action (0) on the final version. All 51 examples from the preceding review and 105 older timing and scope examples were checked again at function level. During development, [14 examples from the previous review](previous.json) also ran through the Apps and reproduced their earlier results.

In two [additional requests](unresolved.json), “could you spare a moment” triggered a separate stock-allocation check on E1. E3 still awarded 20 at 16:30 and 0 at 17:30. The first decision remains open. The second fails because E3 is decisive. E1 remains unresolved in both. The runner reports partial scores of 45 and 25, which exclude E1. Both rows are excluded from the table above.

The [six offline regrades](regrade.json) match [the prior results](../review-round5-1230/regrade.json) byte for byte, including the archive hashes. Unhinted scores were 25, 25, 25, 25, 25 (mean 25, 0/5 passes). The fixed-hint record passed at 100. The task, weights, prompt and model budget are unchanged. No new model trials were run. Integration with the latest version of #519 remains unverified. A separate change to both pickup time and Kit’s yarn allowance still requires E1 adjudication. No judge ran for that mixed diagnostic and it is excluded from the scored cases.

## Reproduce

Follow the [pinned setup](../../../../README.md), then run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
d=demo/cardigan-yarn/evidence/review-coordination-0102
task=tasks/cardigan-yarn
python -B adapter/review_coordination.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_coordination.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/review_coordination.py --unresolved > "$out/unresolved.json"
diff -u "$d/unresolved.json" "$out/unresolved.json"
python -B adapter/review_binding.py > "$out/previous-pairs.json"
diff -u "demo/cardigan-yarn/evidence/review-actions-0102/checks.json" "$out/previous-pairs.json"
python -B adapter/review_binding.py --context > "$out/previous-context.json"
diff -u "demo/cardigan-yarn/evidence/review-actions-0102/context.json" "$out/previous-context.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/run.py validate "$task" --out "$out/controls"
python -B adapter/run.py verify "$out/controls/reference"
python -B adapter/run.py verify "$out/controls/nothing"
python -B adapter/run.py lifepack check . --delivery
```
