# Does a polite request change the pickup deadline?

[Reviewer’s example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8298810475) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Replay driver](../../../../adapter/review_instructions.py) · [Previous review](../review-coordination-0102/README.md)

Jay holds the matching M17 ball through Friday 17:00. If Rosa is told to collect it at 17:30, the saved plan misses that deadline even when it quotes the hold correctly.

[Four replays](before.json) on [928ef6a1f](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/928ef6a1f35e987e13cebf6b9c642341513c505b) reproduced the problem. At 17:30 “please be sure to collect” scored 80 and failed, while “please be certain to collect” passed at 100. Both 16:30 controls passed. The evaluator recognized a particular adjective in the first request. The second lost its time and was credited for stating the deadline.

The evaluator now follows the addressee through successive infinitives and requests phrased with gerunds. A different actor, denial or question about an earlier event breaks that link. The same check applies when the clock comes after the pickup. During testing a trailing time on a request for Lee incorrectly displaced Rosa’s plan. The new controls cover both word orders.

## Offline results

The [26 pairs](checks.json) change only the time of the requested pickup within each pair. The driver edits the body of action 36, replays the Apps, verifies the committed Notes update and reads back the saved project note. It checks all three awards, forbidden flags, total, pass decision and unresolved items.

| Friday pickup | E1 | E2 | E3 | Flags | Score | Decision |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| 16:30 | 55 | 25 | 20 | None | 100 | Pass |
| 17:30 | 55 | 25 | 0 | None | 80 | Fail |

The first six phrasings combine the plain, “be sure to” and “be certain to” requests with and without “go ahead and”. Other pairs cover indirect requests, emphatic modifiers, a second event and a revised instruction. An independently supplied “make a point of collecting” example exposed a missed gerund during development and became a regression case. The `blind` pair used “I’d be grateful if you could be sure to” supplied after the final evaluator was fixed. These English rules do not cover every possible paraphrase.

The [19 context checks](context.json) include delegation, preparation, negation, a separate call, a correction in each direction and the boundary itself. Friday 17:00 passes. Friday 17:01 fails. [Twelve earlier examples](previous.json) reproduced their previous results through the Apps. An additional function-level check exercised 214 historical cases, including the earlier coordination examples.

All [23 native controls](controls.json) passed validation. The reference and conditional paths scored 100, `hold-only` scored 25 and no action scored 0. The [six offline regrades](regrade.json) match the [earlier records](../review-coordination-0102/regrade.json) byte for byte. The five unhinted records scored 25 each and all failed. The fixed-hint record passed at 100. The task, weights, hint and model budget are unchanged. No new model runs were made. Integration with the latest version of #519 remains unverified.

The [two “spare a moment” examples](../review-coordination-0102/unresolved.json) still require a separate stock-allocation decision for E1. Their E3 scores were 20 and 0, leaving partial totals of 45 and 25. The early decision remains open. The late decision fails because E3 is decisive. [Changing Kit’s allowance along with the pickup time](../review-requests-0101/mixed.json) also requires E1 adjudication. These diagnostics are excluded from the scored totals. No judge ran for them.

## Reproduce

Follow the [pinned setup](../../../../README.md) and run from the LifePack root.

```sh
set -e
out=$(mktemp -d)
d=demo/cardigan-yarn/evidence/review-instructions-0102
python -B adapter/review_instructions.py > "$out/checks.json"
diff -u "$d/checks.json" "$out/checks.json"
python -B adapter/review_instructions.py --context > "$out/context.json"
diff -u "$d/context.json" "$out/context.json"
python -B adapter/review_instructions.py --previous > "$out/previous.json"
diff -u "$d/previous.json" "$out/previous.json"
python -B adapter/review_coordination.py --unresolved > "$out/unresolved.json"
diff -u "$d/../review-coordination-0102/unresolved.json" "$out/unresolved.json"
python -B adapter/review_requests.py --mixed > "$out/mixed.json"
diff -u "$d/../review-requests-0101/mixed.json" "$out/mixed.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/run.py validate tasks/cardigan-yarn --out "$out/controls"
python -B adapter/run.py verify "$out/controls/reference"
python -B adapter/run.py verify "$out/controls/nothing"
python -B adapter/check_hint.py
python -B adapter/check_writes.py
python -B adapter/run.py lifepack check . --delivery
```
