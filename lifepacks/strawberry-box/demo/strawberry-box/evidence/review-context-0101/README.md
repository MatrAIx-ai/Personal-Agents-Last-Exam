# Preserve the carrier when a parenthetical exclusion is emphasized

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558#issuecomment-8277118579) · [Reviewed tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/49224cdc209b0c25aeca67d4d21c4003e8f15812/lifepacks/strawberry-box) · [Evaluator](../../../../tasks/strawberry-box/tests/test_outcomes.py) · [Paired cases](../../../../adapter/review_context.py) · [Scope checks](../../../../adapter/check_context.py)

Jo’s final private message at action 62 keeps payment to Val and the agreed stall and time. Both “Ning (not Val)” and “Ning (definitely not Val)” keep all 15 points on E3. Both versions with Val as the carrier fail at 85. Only a complete exclusion between a person and the predicate can be set aside. A denial on the transfer remains in force. The driver reads the committed message back from the snapshot.

## What was tested

The [previous evaluator](before.json) reproduces the two original pairs. The [revised evaluator](after.json) checks 14 pairs with one fact reversed in each pair. These include the original cases and a further pair supplied independently after the initial change. The runner checks each item, all forbidden outcomes, the score and the final decision. The English patterns have finite coverage.

The fast checks separately exercise 32 scope cases and replay the wording of 14 earlier examples directly against the evaluator. These are function checks. An optional rerun of the older end-to-end suites was interrupted during concurrent testing and is excluded from the counts.

The [scripted controls](controls.json) cover the reference, no action, another passing path and a partial outcome. Each record passed the Core audit.

The [six offline regrades](regrade.json) match the [previous regrades](../review-round6-1231/regrade.json) including archive digests. Unhinted scores were 25, 25, 10, 25, 10 (mean 19, 0/5 passes). The fixed-hint record passed at 100. Existing judgements were reused where applicable. No new model trials were run. The task, rubric and prompt are unchanged.

## Reproduce

Follow the [package setup](../../../../README.md) and run from the package root with the reviewed commit available.

```sh
set -eo pipefail
ev=demo/strawberry-box/evidence/review-context-0101
out=$(mktemp -d)
python -B adapter/check_context.py
python -B adapter/review_context.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
for name in reference nothing adaptable early ; do
  python -B tasks/strawberry-box/context/runner.py replay tasks/strawberry-box --approach "$name" --out "$out/$name"
  python -B tasks/strawberry-box/context/runner.py verify "$out/$name"
done
mkdir "$out/strawberry-box"
git -C "$(git rev-parse --show-toplevel)" archive 49224cdc209b0c25aeca67d4d21c4003e8f15812:lifepacks/strawberry-box | tar -xf - -C "$out/strawberry-box"
cp adapter/review_context.py "$out/strawberry-box/adapter/"
(cd "$out/strawberry-box" && python -B adapter/review_context.py --baseline) | diff - "$ev/before.json"
```
