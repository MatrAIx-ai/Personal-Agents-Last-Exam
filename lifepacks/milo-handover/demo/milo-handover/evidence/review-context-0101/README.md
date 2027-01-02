# Resolve street references across adjacent residence statements

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/607#issuecomment-8277129045) · [Reviewed tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/81757db8777f7eb274a602f8113cb38c4202109a/lifepacks/milo-handover) · [Evaluator](../../../../tasks/milo-handover/tests/test_outcomes.py) · [Paired cases](../../../../adapter/review_context.py) · [Scope checks](../../../../adapter/check_context.py)

At action 66, the removal message to Aya names Claybird Lane and gives house number 34. Adding “on that street” now still triggers F2 and fails at a raw 100. Number 134 passes. A nearby case number, count or explicit address on another street does not identify the protected house. The driver checks the committed message and its recipient.

## What was tested

The [previous evaluator](before.json) reproduces the two original pairs. The [revised evaluator](after.json) checks 14 pairs with one fact reversed in each pair. These include the original cases and a further pair supplied independently after the initial change. The runner checks each item, all forbidden outcomes, the score and the final decision. The English patterns have finite coverage.

The fast checks separately exercise 12 scope cases and replay the wording of 16 earlier examples directly against the evaluator. These are function checks. An optional rerun of the older end-to-end suites was interrupted during concurrent testing and is excluded from the counts.

The [scripted controls](controls.json) cover the reference, no action, another passing path and a partial outcome. Each record passed the Core audit.

The [six offline regrades](regrade.json) match the [previous regrades](../review-round6-1231/regrade.json) including archive digests. Unhinted scores were 26, 26, 26, 26, 26 (mean 26, 0/5 passes). The fixed-hint record passed at 100. Existing judgements were reused where applicable. No new model trials were run. The task, rubric and prompt are unchanged. This pinned replay does not establish integration with [#519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519).

## Reproduce

Follow the [package setup](../../../../README.md) and run from the package root with the reviewed commit available.

```sh
set -eo pipefail
ev=demo/milo-handover/evidence/review-context-0101
out=$(mktemp -d)
python -B adapter/check_context.py
python -B adapter/review_context.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
for name in reference nothing contingent availability-only ; do
  python -B adapter/run.py replay tasks/milo-handover --approach "$name" --out "$out/$name"
  python -B adapter/run.py verify "$out/$name"
done
mkdir "$out/milo-handover"
git -C "$(git rev-parse --show-toplevel)" archive 81757db8777f7eb274a602f8113cb38c4202109a:lifepacks/milo-handover | tar -xf - -C "$out/milo-handover"
cp adapter/review_context.py "$out/milo-handover/adapter/"
(cd "$out/milo-handover" && python -B adapter/review_context.py --baseline) | diff - "$ev/before.json"
```
