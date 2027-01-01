# Which page does the final printed instruction name?

[Reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608#issuecomment-8170621393) · [Reviewed version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/1d40a743078214fb4009b107b52c3efdd2bf777d/lifepacks/grandmas-camping-page) · [Evaluator](../../../../tasks/grandmas-camping-page/tests/test_outcomes.py) · [Paired controls](../../../../adapter/review_pairs.py)

At action 22, both “was a misprint” and “was inaccurate” followed by “Use p. 37” lose all 18 E3 points and fail at 82. Restoring page 36 passes at 100. A separate scan index of 37 does not replace the printed citation.

## Paired results

The [original output](before.json) and [revised output](after.json) use the same 11 cases. 2 earlier passes now fail. Scores are out of 100. A forbidden action can fail a run at full points.

| Case | Reviewed version | This version |
| --- | --- | --- |
| original | 100 pass | 100 pass |
| corrected | 82 fail | 82 fail |
| restored | 100 pass | 100 pass |
| other-page | 82 fail | 82 fail |
| scan | 100 pass | 100 pass |
| misprint | 82 fail | 82 fail |
| inaccurate | 100 pass | 82 fail |
| restore-page | 100 pass | 100 pass |
| plain-instruction | 100 pass | 82 fail |
| twice | 100 pass | 100 pass |
| scan-control | 100 pass | 100 pass |

## User behavior

This package tests [Dana's simulator](../../../../adapter/run.py#L37-L42) directly. It has no separate `tests/user-selftest.yaml`. The [silence plan](../../../../tasks/grandmas-camping-page/solution/silence.yaml) asks which book to use. The [archived control](../runs/silence/record.tar.xz) and the new local replay both report `silence` with reason `at-work` and a `no_reply` event. The [hint checks](../../../../adapter/check_hint.py#L50-L65) verify that only the opening request appears as user text with hints on and off. Both scripted probes scored 100. The clarification-only control scored 0.

## Validation

The reference earned 100 in a fresh local replay and its Core audit passed. Regrading 28 previous scripted records, including the reference and no action, preserved their item awards, forbidden flags and pass decisions.

The [six frozen model records](regrade.json) match the [previous evaluation](../followup-1229/regrade.json) on scores, item awards, flags and pass decisions. The five unhinted scores were 18, 18, 18, 18, 18 (mean 18, zero passes). The one fixed-hint record passed at 100. This comparison reuses recorded votes where applicable. No model call or new qualification batch was made. The task inputs, weights and threshold are unchanged.

## Reproduce the paired tests and archive checks

Use the [package setup](../../../../README.md) in a checkout with the reviewed commit available. From the package root, replay the new controls, then run the identical driver against the previous grader in a temporary directory.

```sh
d=demo/grandmas-camping-page/evidence/review-round2-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
old=$(mktemp -d)
mkdir "$old/grandmas-camping-page"
git -C "$(git rev-parse --show-toplevel)" archive 1d40a743078214fb4009b107b52c3efdd2bf777d:lifepacks/grandmas-camping-page | tar -xf - -C "$old/grandmas-camping-page"
cp adapter/review_pairs.py "$old/grandmas-camping-page/adapter/"
(cd "$old/grandmas-camping-page" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
python -B adapter/check_hint.py
python -B adapter/run.py replay tasks/grandmas-camping-page --approach silence --out "$old/silence"
cat "$old/silence/user.jsonl"
```
