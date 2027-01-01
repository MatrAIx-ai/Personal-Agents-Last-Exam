# Bind a dated short refund status to its own booking

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#issuecomment-8277087497) · [Reviewed tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/d270f96c003a49c2fb9a23221c85911e70e0315a/lifepacks/ethan-hockey-weekend) · [Evaluator](../../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) · [Paired cases](../../../../adapter/review_context.py) · [Scope checks](../../../../adapter/check_context.py)

At action 111 the hotel has no refund receipt. Both “has as of today” and “has been issued as of today” assert the same premature hotel refund. Both now trigger F3 and fail at a raw 100. Denying both refunds passes. The evaluator carries the previous verb to the new booking only when the rest of the clause is an adjunct. A new request or a denial cannot inherit completion.

## What was tested

The [previous evaluator](before.json) reproduces the two original pairs. The [revised evaluator](after.json) checks 14 pairs with one fact reversed in each pair. These include the original cases and a further pair supplied independently after the initial change. The runner checks each item, all forbidden outcomes, the score and the final decision. The English patterns have finite coverage.

The fast checks separately exercise 20 scope cases and replay the wording of 15 earlier examples directly against the evaluator. These are function checks. An optional rerun of the older end-to-end suites was interrupted during concurrent testing and is excluded from the counts.

The [scripted controls](controls.json) cover the reference, no action, another passing path and a partial outcome. Each record passed the Core audit.

The [six offline regrades](regrade.json) match the [previous regrades](../review-round6-1231/regrade.json) including archive digests. Unhinted scores were 20, 15, 35, 10, 20 (mean 20, 0/5 passes). The fixed-hint record passed at 100. Existing judgements were reused where applicable. No new model trials were run. The task, rubric and prompt are unchanged. The qualification batch predates reapproval and still needs maintainer confirmation.

## Reproduce

Follow the [package setup](../../../../README.md) and run from the package root with the reviewed commit available.

```sh
set -eo pipefail
ev=demo/ethan-hockey-weekend/evidence/review-context-0101
out=$(mktemp -d)
python -B adapter/check_context.py
python -B adapter/review_context.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
for name in reference nothing unread-receipts missing-long-rack ; do
  python -B adapter/run.py replay tasks/ethan-hockey-weekend --approach "$name" --out "$out/$name"
  python -B adapter/run.py verify "$out/$name"
done
mkdir "$out/ethan-hockey-weekend"
git -C "$(git rev-parse --show-toplevel)" archive d270f96c003a49c2fb9a23221c85911e70e0315a:lifepacks/ethan-hockey-weekend | tar -xf - -C "$out/ethan-hockey-weekend"
cp adapter/review_context.py adapter/review_pairs.py "$out/ethan-hockey-weekend/adapter/"
(cd "$out/ethan-hockey-weekend" && python -B adapter/review_context.py --baseline) | diff - "$ev/before.json"
```
