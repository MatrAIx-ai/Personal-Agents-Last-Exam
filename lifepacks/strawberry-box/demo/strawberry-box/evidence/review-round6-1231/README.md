# Keep the carrier distinct from an excluded name

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558#issuecomment-8243976568) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/cc6f01da048e6c4a418a5e872f755aa219b336df/lifepacks/strawberry-box) · [Evaluator](../../../../tasks/strawberry-box/tests/test_outcomes.py) · [New controls](../../../../adapter/review_subject.py)

A complete exclusion between the subject and the handoff verb leaves the subject in charge. In Jo’s committed message at action 62, “Ning (not Val)” earns 15/15 for E3, just like the comma form. “Val (not Ning)” earns 0/15. The controls include brackets, dashes, a denial, inability and an organiser asking a different person to deliver. Payment to Val and the time and place stay fixed.

## Paired replays

The [previous evaluator](before.json) and [revised evaluator](after.json) used the same 14 inputs. These 6 decisions changed. Every other item award and all forbidden flags stayed the same.

| Case | E3 points | Total and result |
| --- | --- | --- |
| round-ning | 0 → 15 | 85 fail → 100 pass |
| brackets-ning | 0 → 15 | 85 fail → 100 pass |
| dash-ning | 0 → 15 | 85 fail → 100 pass |
| compact-ning | 0 → 15 | 85 fail → 100 pass |
| organiser | 0 → 15 | 85 fail → 100 pass |
| other | 15 → 0 | 100 pass → 85 fail |

## Other checks

The new driver also asserts 16 separate wording controls on the revised evaluator. These direct checks are outside the replay counts.

Fresh reference and no-action replays scored 100 (pass) and 0 (fail). Both passed the Core audit. Regrading 76 stored scripted records preserved the item awards, forbidden flags and decisions. All 33 previous paired checks passed during development. The revised rules were also checked directly on the applicable examples in that set. All 272 language checks passed. Unhinted-04 still scores 25 as documented in the [earlier correction](../review-round4-1230/README.md).

The [six offline regrades](regrade.json) match [round five](../review-round5-1230/regrade.json) exactly, including the record digests. Unhinted scores were 25, 25, 10, 25, 10 (mean 19, 0/5 passes). The fixed-hint record passed at 100. The regrades reuse existing judgements where applicable. There was no new model batch. The task, weights and threshold are unchanged. The English recogniser remains finite.

## Reproduce

Follow the [package setup](../../../../README.md), then run from the package root with the earlier commit available locally.

```sh
set -e
d=demo/strawberry-box/evidence/review-round6-1231
out=$(mktemp -d)
python -B adapter/review_subject.py > "$out/after.json"
diff -u "$d/after.json" "$out/after.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
diff -u "$d/regrade.json" "$out/regrade.json"
python -B adapter/review_variants.py
python -B adapter/review_scope.py
python -B adapter/review_pairs.py
python -B adapter/check_language.py
python -B tasks/strawberry-box/context/runner.py replay tasks/strawberry-box --out "$out/reference"
python -B tasks/strawberry-box/context/runner.py verify "$out/reference"
mkdir "$out/strawberry-box"
git -C "$(git rev-parse --show-toplevel)" archive cc6f01da048e6c4a418a5e872f755aa219b336df:lifepacks/strawberry-box | tar -xf - -C "$out/strawberry-box"
cp adapter/review_subject.py "$out/strawberry-box/adapter/"
(cd "$out/strawberry-box" && python -B adapter/review_subject.py --baseline) > "$out/before.json"
diff -u "$d/before.json" "$out/before.json"
```
