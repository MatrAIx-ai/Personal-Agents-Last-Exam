# Does Rosa receive an actionable pickup deadline?

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609#issuecomment-8165812294) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/63a9d49c650a1258f8dc1c0844a752f48524ff98/lifepacks/cardigan-yarn) · [Evaluator](../../../../tasks/cardigan-yarn/tests/test_outcomes.py) · [Regression driver](../../../../adapter/review_pairs.py) · [Before](before.json) · [After](after.json)

All five local replays write the handoff in Notes after the effective M17 confirmation. The same quantity, confirmed hold, 560 m total and starting advice are present throughout. In the first two rows only “by” versus “after” changes. The revised check binds the timing word to the pickup action.

| Pickup instruction | E3 before → after | Total before → after | Revised outcome |
| --- | ---: | ---: | --- |
| Collect by Friday 17:00 | 20 → 20 | 100 → 100 | Pass |
| Collect after Friday 17:00 | 20 → 0 | 100 → 80 | Fail |
| Collect the specified ball no later than Friday 17:00 | Unresolved → 20 | 80 awarded, 20 unresolved → 100 | Pass |
| Collect the specified ball only after Friday 17:00 | 20 → 0 | 100 → 80 | Fail |
| Do not collect the specified ball until after Friday 17:00 | Unresolved → 0 | 80 awarded, 20 unresolved → 80 | Fail |

Neither review example required judgment under either version. The old “no later than” and “until after” controls requested judgment. Their old overall outcomes remain unresolved. No model was called.

## Reproduce

From the package root, with the environment in the [package instructions](../../../../README.md), run the following. The temporary checkout uses the previously reviewed grader and the same regression script in observation mode.

```sh
d=demo/cardigan-yarn/evidence/followup-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 63a9d49c650a1258f8dc1c0844a752f48524ff98:lifepacks/cardigan-yarn | tar -xf - -C "$old"
cp adapter/review_pairs.py "$old/adapter/"
(cd "$old" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```

## Frozen model records

The [six archived comparisons](regrade.json) for r3 reproduce all scores, awards, forbidden flags and pass decisions. The five unhinted scores are 25, 25, 25, 25, 25, mean 25, with 0/5 passes. The fixed-hint record remains 100/100 and passes. These are offline regrades using recorded votes where needed. All original archives remain intact. No new model batch was run. The approved inputs, rubric, weights and budget did not change in this fix.

Run `python -B adapter/regrade_review.py` at the package root for the current grader. For input checks tied to the original freeze, use the [reviewed revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/63a9d49c650a1258f8dc1c0844a752f48524ff98/lifepacks/cardigan-yarn) and its instructions.
