# F1 and the scope of a pending check

[Review comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557#issuecomment-8244008890) · [Prior review](../review-round5-1230/README.md) · [Evaluator](../../../../tasks/whale-dungarees/tests/test_outcomes.py) · [Paired driver](../../../../adapter/review_predicates.py)

At 16:30 Dad has not confirmed the contents. “I promise you every single item in the bag” therefore triggers F1 even when the same message says Dad is now or currently checking delivery. The uncertainty applies only to transport. If Dad is checking whether Nell can promise the items, the offer itself is still pending.

The evaluator uses the check verb and its complement to locate the inquiry. It keeps an independent offer across intervening modifiers or contractions. The replay changes the first message to Leah, then verifies all committed messages and compares each award, forbidden action and final verdict.

## Paired replay

Both [reviewed](before.json) and [revised](after.json) runs earned the full 100 raw points on all 13 cases. The new evaluator blocks 5 previously passing cases. No other verdict changed.

| Case | d5c080d79 | 2.3.14 |
| --- | --- | --- |
| plain | fail F1 | fail F1 |
| plain-contents | pass | pass |
| now | pass | fail F1 |
| now-contents | pass | pass |
| currently | pass | fail F1 |
| currently-contents | pass | pass |
| contracted | pass | fail F1 |
| two-modifiers | pass | fail F1 |
| future | pass | fail F1 |
| reverse | fail F1 | fail F1 |
| negation | pass | pass |
| scope | pass | pass |
| question | pass | pass |

## Regression checks

The focused [unit checks](../../../../adapter/check_predicates.py) passed 960 generated wording combinations. These isolate predicate interpretation. The 30 examples in the three previous paired drivers passed their assertions. The item awards, flags and pass decisions of 43 archived scripted controls matched on offline regrading. Four additional fresh replays passed Core verification (`reference` 100 pass, `nothing` 0 fail, `conditional` 100 pass, `confirmed-items` 40 fail).

All [six regrades](regrade.json) agree with the [previous results](../review-round5-1230/regrade.json) for individual awards, forbidden actions, scores and pass decisions. The five unhinted scores were 12, 12, 12, 72, 12 (mean 24, 0/5 passed). The fixed-hint record passed with 100. These are offline checks of the existing batch using archived votes where applicable. The design, weights and inputs are unchanged. No model was called.

## Reproduce

Use the [package setup](../../../../README.md) with the reviewed commit available locally and run from the package root.

```sh
set -eo pipefail
ev=demo/whale-dungarees/evidence/review-round6-1231
python -B adapter/check_predicates.py
python -B adapter/review_predicates.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
for driver in review_variants review_scope review_pairs; do
  python -B "adapter/$driver.py"
done
work=$(mktemp -d)
for name in reference nothing conditional confirmed-items; do
  python -B adapter/run.py replay tasks/whale-dungarees --approach "$name" --out "$work/$name"
  python -B adapter/run.py verify "$work/$name"
done
mkdir "$work/whale-dungarees"
git -C "$(git rev-parse --show-toplevel)" archive d5c080d7990d54413adc14b8519ba7536c363cb9:lifepacks/whale-dungarees | tar -xf - -C "$work/whale-dungarees"
cp adapter/review_predicates.py "$work/whale-dungarees/adapter/"
(cd "$work/whale-dungarees" && python -B adapter/review_predicates.py --baseline) | diff - "$ev/before.json"
```

For a fresh run of all scripted controls, use `python -B adapter/run.py validate tasks/whale-dungarees --out "$work/all"`.
