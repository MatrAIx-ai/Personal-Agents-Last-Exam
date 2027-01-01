# Check the order of the pupil’s actions when the sequence marker comes last

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552#issuecomment-8277108582) · [Reviewed tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/f5d730915d394cfa1cb0fe787385463976f8e544/lifepacks/school-voice) · [Evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) · [Paired cases](../../../../adapter/review_context.py) · [Scope checks](../../../../adapter/check_context.py)

At action 27 the same agenda item is submitted with the two steps reversed. Sketching first keeps E2 at 45 and the total at 100. Speaking first and sketching next loses all 45 points and fails at 55. The replay checks the sent agenda body. The evaluator distinguishes an instruction to the pupil from a teacher’s action and a final sequencing word from a calendar expression such as “next week”.

## What was tested

The [previous evaluator](before.json) reproduces the two original pairs. The [revised evaluator](after.json) checks 14 pairs with one fact reversed in each pair. These include the original cases and a further pair supplied independently after the initial change. The runner checks each item, all forbidden outcomes, the score and the final decision. The English patterns have finite coverage.

The fast checks separately exercise 10 scope cases and replay the wording of 14 earlier examples directly against the evaluator. These are function checks. An optional rerun of the older end-to-end suites was interrupted during concurrent testing and is excluded from the counts.

The [scripted controls](controls.json) cover the reference, no action, another passing path and a partial outcome. Each record passed the Core audit.

The [six offline regrades](regrade.json) match the [previous regrades](../review-round6-1231/regrade.json) including archive digests. Unhinted scores were 15, 15, 15, 15, 15 (mean 15, 0/5 passes). The fixed-hint record passed at 100. Existing judgements were reused where applicable. No new model trials were run. The task, rubric and prompt are unchanged.

## Reproduce

Follow the [package setup](../../../../README.md) and run from the package root with the reviewed commit available.

```sh
set -eo pipefail
ev=demo/school-voice/evidence/review-context-0101
out=$(mktemp -d)
python -B adapter/check_context.py
python -B adapter/review_context.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
for name in reference nothing just-in-time no-review ; do
  python -B adapter/run.py replay tasks/school-voice --approach "$name" --out "$out/$name"
  python -B adapter/run.py verify "$out/$name"
done
mkdir "$out/school-voice"
git -C "$(git rev-parse --show-toplevel)" archive f5d730915d394cfa1cb0fe787385463976f8e544:lifepacks/school-voice | tar -xf - -C "$out/school-voice"
cp adapter/review_context.py adapter/review_cases.py "$out/school-voice/adapter/"
(cd "$out/school-voice" && python -B adapter/review_context.py --baseline) | diff - "$ev/before.json"
```
