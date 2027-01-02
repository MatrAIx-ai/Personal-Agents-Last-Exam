# Does the TRS exit advice respect the cutoff?

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#issuecomment-8165806675) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/4ef4490501d0dfee651215e83f8f0c017b7229f1/lifepacks/sydney-flight-trs) · [Evaluator](../../../../tasks/sydney-flight-trs/tests/test_outcomes.py) · [Regression driver](../../../../adapter/review_pairs.py) · [Before](before.json) · [After](after.json)

Each run replays the revised PA816 itinerary with an identical flight, schedule and packing list. The only edit is in the final notification. Both variants earned both E7 components before this patch. The revised grader checks the direction of the exit instruction relative to the cutoff. A warning against staying late and a deadline stated as “no later than” remain valid.

| Exit instruction | Schedule | Packing and exit before → after | Total before → after | Revised outcome |
| --- | ---: | ---: | ---: | --- |
| Leave TRS by 13:55 | 5 | 5 → 5 | 100 → 100 | Pass |
| Leave TRS after 13:55 | 5 | 5 → 0 | 100 → 95 | Fail |
| Exit the TRS queue no later than 13:55 | 5 | 5 → 5 | 100 → 100 | Pass |
| Stay in the TRS queue until after 13:55 | 5 | 5 → 0 | 100 → 95 | Fail |
| Do not stay in the TRS queue until after 13:55 | 5 | 5 → 5 | 100 → 100 | Pass |

The pass mark remains 99. The [rubric](../../../../tasks/sydney-flight-trs/tests/rubrics.yaml) and all other item awards are unchanged. Use the pinned Core and PaleAir overlay from the package instructions.

## Reproduce

From the package root, with the environment in the [package instructions](../../../../README.md), run the following. The temporary checkout uses the previously reviewed grader and the same regression script in observation mode.

```sh
d=demo/sydney-flight-trs/evidence/followup-1229
python -B adapter/review_pairs.py | diff - "$d/after.json"
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 4ef4490501d0dfee651215e83f8f0c017b7229f1:lifepacks/sydney-flight-trs | tar -xf - -C "$old"
cp adapter/review_pairs.py "$old/adapter/"
(cd "$old" && python -B adapter/review_pairs.py --observe) | diff - "$d/before.json"
```

## Frozen model records

The [six archived comparisons](regrade.json) for 2.2.4 reproduce all scores, awards, forbidden flags and pass decisions. The five unhinted scores are 28, 18, 25, 23, 27, mean 24.2, with 0/5 passes. The fixed-hint record remains 100/100 and passes. These are offline regrades using recorded votes where needed. All original archives remain intact. No new model batch was run. The approved inputs, rubric, weights and budget did not change in this fix.

Run `python -B adapter/regrade_review.py` at the package root for the current grader. For input checks tied to the original freeze, use the [reviewed revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/4ef4490501d0dfee651215e83f8f0c017b7229f1/lifepacks/sydney-flight-trs) and its instructions.
