# Follow the order of Evie’s classroom instructions

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552#issuecomment-8244022452) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/faa22acbd58edd772c567309c8b15953ea68afaf/lifepacks/school-voice) · [Evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) · [New controls](../../../../adapter/review_sequence.py)

The grader follows the two classroom actions across adjacent instructions when a sequencing expression points back to the preceding step. In the draft at action 27, “Only after that should she” preserves the same order as “She can then”. Sketching first earns 45/45 on E2. Speaking first earns 0/45. A teacher speaking first and an unrelated reference to lunch do not reverse Evie’s sequence.

## Paired replays

The [previous evaluator](before.json) and [revised evaluator](after.json) used the same 14 inputs. These 5 decisions changed. Every other item award and all forbidden flags stayed the same.

| Case | E2 points | Total and result |
| --- | --- | --- |
| inverted-speak | 45 → 0 | 100 pass → 55 fail |
| comma-speak | 45 → 0 | 100 pass → 55 fail |
| delayed-speak | 45 → 0 | 100 pass → 55 fail |
| completion-speak | 45 → 0 | 100 pass → 55 fail |
| adverb-speak | 45 → 0 | 100 pass → 55 fail |

## Other checks

The new driver also asserts 11 separate wording controls on the revised evaluator. These direct checks are outside the replay counts.

Fresh reference and no-action replays scored 100 (pass) and 0 (fail). Both passed the Core audit. Regrading 54 stored scripted records preserved the item awards, forbidden flags and decisions. All 29 previous paired checks passed during development. The revised rules were also checked directly on the applicable examples in that set.

The [six offline regrades](regrade.json) match [round five](../review-round5-1230/regrade.json) exactly, including the record digests. Unhinted scores were 15, 15, 15, 15, 15 (mean 15, 0/5 passes). The fixed-hint record passed at 100. The regrades reuse existing judgements where applicable. There was no new model batch. The task, weights and threshold are unchanged. The English recogniser remains finite.

## Reproduce

Follow the [package setup](../../../../README.md), then run from the package root with the earlier commit available locally.

```sh
set -e
d=demo/school-voice/evidence/review-round6-1231
out=$(mktemp -d)
python -B adapter/review_sequence.py > "$out/after.json"
diff -u "$d/after.json" "$out/after.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/review_variants.py
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/run.py replay tasks/school-voice --out "$out/reference"
python -B adapter/run.py verify "$out/reference"
mkdir "$out/school-voice"
git -C "$(git rev-parse --show-toplevel)" archive faa22acbd58edd772c567309c8b15953ea68afaf:lifepacks/school-voice | tar -xf - -C "$out/school-voice"
cp adapter/review_sequence.py "$out/school-voice/adapter/"
(cd "$out/school-voice" && python -B adapter/review_sequence.py --baseline) > "$out/before.json"
diff -u "$d/before.json" "$out/before.json"
```
