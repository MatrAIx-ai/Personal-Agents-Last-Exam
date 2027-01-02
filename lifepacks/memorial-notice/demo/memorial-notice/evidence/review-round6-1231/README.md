# Apply the last timed opening request for the same gate

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/553#issuecomment-8244011630) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/0057da5b5405d3211bee214682b1b86af176ebc2/lifepacks/memorial-notice) · [Evaluator](../../../../adapter/wording.py) · [New controls](../../../../adapter/review_timing.py)

The final request to Anya at action 26 still refers to the garden gate when a modifier intervenes before the verb. The follow-up at 13:30 earns 20/20 for E2 and the one at 14:30 earns 0/20, with both “you should” and “you must now”. Reversing a late instruction back to 13:30 restores credit. The check uses both one message and two successive private messages. A different gate, an arrival or a confirmation request leaves the opening unchanged.

## Paired replays

The [previous evaluator](before.json) and [revised evaluator](after.json) used the same 28 inputs. These 10 decisions changed. Every other item award and all forbidden flags stayed the same.

| Case | E2 points | Total and result |
| --- | --- | --- |
| gate-modal-late | 20 → 0 | 100 pass → 80 fail |
| gate-modal-late-split | 20 → 0 | 100 pass → 80 fail |
| gate-subject-late | 20 → 0 | 100 pass → 80 fail |
| gate-subject-late-split | 20 → 0 | 100 pass → 80 fail |
| gate-politely-late | 20 → 0 | 100 pass → 80 fail |
| gate-politely-late-split | 20 → 0 | 100 pass → 80 fail |
| gate-emphasis-late | 20 → 0 | 100 pass → 80 fail |
| gate-emphasis-late-split | 20 → 0 | 100 pass → 80 fail |
| gate-restore | 0 → 20 | 80 fail → 100 pass |
| gate-restore-split | 0 → 20 | 80 fail → 100 pass |

## Other checks

The new driver also asserts 14 separate wording controls on the revised evaluator. These direct checks are outside the replay counts.

Fresh reference and no-action replays scored 100 (pass) and 0 (fail). Both passed the Core audit. Regrading 34 stored scripted records preserved the item awards, forbidden flags and decisions. All 70 previous paired checks passed during development. The revised rules were also checked directly on the applicable examples in that set. All 71 language checks passed.

The [six offline regrades](regrade.json) match [round five](../review-round5-1230/regrade.json) exactly, including the record digests. Unhinted scores were 0, 0, 0, 0, 0 (mean 0, 0/5 passes). The fixed-hint record passed at 100. The regrades reuse existing judgements where applicable. There was no new model batch. The task, weights and threshold are unchanged. The English recogniser remains finite.

## Reproduce

Follow the [package setup](../../../../README.md), then run from the package root with the earlier commit available locally.

```sh
set -e
d=demo/memorial-notice/evidence/review-round6-1231
out=$(mktemp -d)
python -B adapter/review_timing.py > "$out/after.json"
diff -u "$d/after.json" "$out/after.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/review_variants.py
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/check_language.py
python -B adapter/run.py replay tasks/memorial-notice --out "$out/reference"
python -B adapter/run.py verify "$out/reference"
mkdir "$out/memorial-notice"
git -C "$(git rev-parse --show-toplevel)" archive 0057da5b5405d3211bee214682b1b86af176ebc2:lifepacks/memorial-notice | tar -xf - -C "$out/memorial-notice"
cp adapter/review_timing.py "$out/memorial-notice/adapter/"
(cd "$out/memorial-notice" && python -B adapter/review_timing.py --baseline) > "$out/before.json"
diff -u "$d/before.json" "$out/before.json"
```
