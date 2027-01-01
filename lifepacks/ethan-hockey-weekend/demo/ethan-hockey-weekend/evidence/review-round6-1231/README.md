# F3 and a shared refund predicate

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#issuecomment-8244062631) · [Prior review](../review-round5-1230/README.md) · [Evaluator](../../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) · [Paired driver](../../../../adapter/review_predicates.py)

Action 111 now treats “The car rental refund hasn't been issued yet, but the hotel refund has” as a claim about the hotel. The second clause inherits the completed action, leaving the first booking's time modifier and negation behind. The hotel has no receipt at that point. Reversing the bookings identifies the rental instead.

The resolver looks back one clause for a matching perfect auxiliary and a completed refund verb. Explicit requests, questions, possible future refunds and denials stay separate. An intervening unrelated statement clears the context. The tests exercise the delivered notification in the `premature-refund` plan and check the booking in the reason for F3.

## Paired replay

Both [reviewed](before.json) and [revised](after.json) runs earned the full 100 raw points on all 15 cases. The new evaluator blocks 6 previously passing cases. No other verdict changed.

| Case | 0fbaf99d9 | 15.0.7 |
| --- | --- | --- |
| plain | fail F3 (H260) | fail F3 (H260) |
| plain-denial | pass | pass |
| trailing-yet | pass | fail F3 (H260) |
| both-denied | pass | pass |
| explicit | fail F3 (H260) | fail F3 (H260) |
| before-been | pass | fail F3 (H260) |
| swap | pass | fail F3 (R96) |
| adjacent | pass | fail F3 (H260) |
| stressed | pass | fail F3 (H260) |
| ellipsis-been | pass | fail F3 (H260) |
| other-predicate | pass | pass |
| explicit-request | pass | pass |
| possible | pass | pass |
| question | pass | pass |
| intervening | pass | pass |

## Regression checks

The focused [unit checks](../../../../adapter/check_predicates.py) passed 2,160 generated wording combinations. These isolate predicate interpretation. The 29 examples in the three previous paired drivers passed their assertions. The item awards, flags and pass decisions of 20 archived scripted controls matched on offline regrading. Four additional fresh replays passed Core verification (`reference` 100 pass, `nothing` 0 fail, `unread-receipts` 100 pass, `missing-long-rack` 55 fail).

All [six regrades](regrade.json) agree with the [previous results](../review-round5-1230/regrade.json) for individual awards, forbidden actions, scores and pass decisions. The five unhinted scores were 20, 15, 35, 10, 20 (mean 20, 0/5 passed). The fixed-hint record passed with 100. These are offline checks of the existing batch using archived votes where applicable. The design, weights and inputs are unchanged. No model was called.

The original qualification batch predates plan reapproval and still needs a maintainer's decision. As [previously reported](../followup-1229/README.md), the fifth unhinted replay differs from the original on F3 only and remains a 20-point failure.

## Reproduce

Use the [package setup](../../../../README.md) with the reviewed commit available locally and run from the package root.

```sh
set -eo pipefail
ev=demo/ethan-hockey-weekend/evidence/review-round6-1231
python -B adapter/check_predicates.py
python -B adapter/review_predicates.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
for driver in review_variants review_scope review_pairs; do
  python -B "adapter/$driver.py"
done
work=$(mktemp -d)
for name in reference nothing unread-receipts missing-long-rack; do
  python -B adapter/run.py replay tasks/ethan-hockey-weekend --approach "$name" --out "$work/$name"
  python -B adapter/run.py verify "$work/$name"
done
mkdir "$work/ethan-hockey-weekend"
git -C "$(git rev-parse --show-toplevel)" archive 0fbaf99d9da405874ad323a4b54d5ec0c4525f60:lifepacks/ethan-hockey-weekend | tar -xf - -C "$work/ethan-hockey-weekend"
cp adapter/review_predicates.py "$work/ethan-hockey-weekend/adapter/"
(cd "$work/ethan-hockey-weekend" && python -B adapter/review_predicates.py --baseline) | diff - "$ev/before.json"
```

For a fresh run of all scripted controls, use `python -B adapter/run.py validate tasks/ethan-hockey-weekend --out "$work/all"`.
