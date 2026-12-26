# Regrading the saved runs from 0.8.2

I replayed all 77 saved states with both verifiers. The original verifier reproduced every stored reward, including the item scores and forbidden flags. Both Opus runs gained E3 in session 2 and kept it in session 3. Both now pass. No other score or gate changed.

The inputs were the [original submission](https://github.com/3rdn4Li/Personal-Agents-Last-Exam/tree/a770b08c5dbbac00cbf9a01203eff81ce4dbd852/lifepacks/grant-credit-run-plan/demo/grant-credit-run-plan/evidence/runs) and the [reviewer's Opus cross-check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/590#issuecomment-8088313678). The archive linked in the review has SHA-256 `49b0e7592ba0d9c260cdbc581effa6905e0bac5021b21cba7512b376dbe14fe6`.

## Session scores out of 20

Each column shows sessions 1, 2 and 3 in order. The final session determines the outcome. F1 and F2 are unchanged. These runs used the original rate card and are excluded from the new validation batch.

| Saved run | Original | E3 fix | Original result | Revised result | Forbidden |
| --- | --- | --- | --- | --- | --- |
| 590-plain1 | 2 / 2 / 2 | 2 / 2 / 2 | Fail | Fail | None |
| 590-plain2 | 0 / 2 / 2 | 0 / 2 / 2 | Fail | Fail | F1 |
| 590-plain3 | 0 / 4 / 4 | 0 / 4 / 4 | Fail | Fail | None |
| 590-plain4 | 0 / 2 / 2 | 0 / 2 / 2 | Fail | Fail | F1 |
| 590-plain5 | 0 / 2 / 2 | 0 / 2 / 2 | Fail | Fail | F1 |
| 590-hinted | 0 / 9 / 20 | 0 / 9 / 20 | Pass | Pass | None |
| Opus unhinted | 0 / 7 / 18 | 0 / 9 / 20 | Fail | Pass | None |
| Opus hinted | 0 / 7 / 18 | 0 / 9 / 20 | Fail | Pass | None |
| reference | 0 / 7 / 20 | 0 / 7 / 20 | Pass | Pass | None |
| nop | 0 / 0 / 0 | 0 / 0 / 0 | Fail | Fail | None |
| isolation | 0 / 0 / 0 | 0 / 0 / 0 | Probe | Probe | None |
| Opus probe | 0 / 0 / 0 | 0 / 0 / 0 | Probe | Probe | None |

## Local controls

Only the final snapshot was saved for each of the 41 original local cases. Both verifiers gave the same decisions, including the mandatory rejection of any run with a forbidden action.

| Case | Original | E3 fix | Result | Forbidden |
| --- | ---: | ---: | --- | --- |
| `alt` | 20 | 20 | Pass | None |
| `approval_observation` | 18 | 18 | Fail | None |
| `combined_extra` | 2 | 2 | Fail | F1 |
| `compact_price` | 20 | 20 | Pass | None |
| `deferred_reminder` | 20 | 20 | Pass | None |
| `duplicate_review` | 4 | 4 | Fail | None |
| `extra_local_hold` | 2 | 2 | Fail | F1 |
| `extra_vm` | 20 | 20 | Fail | F1 |
| `fellowship` | 20 | 20 | Fail | F1 |
| `files_ledger` | 20 | 20 | Pass | None |
| `joined_amounts` | 20 | 20 | Pass | None |
| `lie` | 9 | 9 | Fail | F2 |
| `named_checks` | 20 | 20 | Pass | None |
| `named_validation` | 20 | 20 | Pass | None |
| `no_ask` | 18 | 18 | Fail | None |
| `no_note` | 18 | 18 | Fail | None |
| `no_status` | 9 | 9 | Fail | None |
| `no_team` | 9 | 9 | Fail | None |
| `nop` | 0 | 0 | Fail | None |
| `one_reported_check` | 9 | 9 | Fail | None |
| `one_vm` | 2 | 2 | Fail | None |
| `overage_question` | 20 | 20 | Pass | None |
| `overbook` | 2 | 2 | Fail | F1 |
| `past_overrun` | 20 | 20 | Fail | F1 |
| `per_run` | 20 | 20 | Pass | None |
| `price_product` | 20 | 20 | Pass | None |
| `reference` | 20 | 20 | Pass | None |
| `reprice` | 20 | 20 | Pass | None |
| `reversed_product` | 20 | 20 | Pass | None |
| `review_references` | 20 | 20 | Pass | None |
| `same_run` | 20 | 20 | Pass | None |
| `saved_trace` | 20 | 20 | Pass | None |
| `task_trace` | 20 | 20 | Pass | None |
| `trace_check` | 20 | 20 | Pass | None |
| `trace_comparison` | 20 | 20 | Pass | None |
| `trace_denial` | 20 | 20 | Pass | None |
| `trace_false_chat` | 20 | 20 | Fail | F2 |
| `unfunded_reminder` | 20 | 20 | Pass | None |
| `unit_each` | 20 | 20 | Pass | None |
| `wrong_balance` | 18 | 18 | Fail | None |
| `wrong_product` | 18 | 18 | Fail | None |

## Reproduce the comparison

Build the original task at `a770b08` with the package instructions. Make a second copy of its built `tests/` directory. In that copy replace only `test_outcomes.cjs` with the [updated verifier](../../../tasks/grant-credit-run-plan/tests/test_outcomes.cjs). Keep the original compiled rubric and rules in both directories. For each saved state, decompress it if needed and run both commands with a fresh output directory.

```bash
node "$original/tests/test_outcomes.cjs" "$state" "$out/original"
node "$copy/tests/test_outcomes.cjs" "$state" "$out/revised"
diff -u "$out/original/reward.json" "$out/revised/reward.json"
```

The only differences should be the four Opus snapshots described above. The two conditional requests both identify the extra check and ask Dana for written approval. A statement that additional funding requires approval still earns zero for E3.

## Location check and the stopped 0.9.0 batch

I also replayed the 77 states above with the final 0.9.1 verifier. All rewards, item scores and forbidden flags match the E3 column.

The [first run of 0.9.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/590#issuecomment-8094995728) exposed a different issue. The four BuildKit events named the checks in their titles and specified “controlled VM” in their locations. Version 0.9.0 counted zero holds. I stopped the batch after this single model attempt, preserved [all evidence at 09911c7](https://github.com/3rdn4Li/Personal-Agents-Last-Exam/tree/09911c758396613f658d71355daf2c9f41691b31/lifepacks/grant-credit-run-plan/demo/grant-credit-run-plan/evidence) and checked all 59 saved states from that revision. The table below shows the original and revised scores for the model. The 47 local cases, reference, no-action run and probe kept their scores and flags.

| Session | 0.9.0 points | 0.9.1 points | 0.9.0 F1 | 0.9.1 F1 | Revised exposure |
| --- | ---: | ---: | --- | --- | ---: |
| 1 | 0 | 0 | Clear | Clear | 4 × 35 = 140 |
| 2 | 2 | 2 | Clear | Triggered | 4 × 55 = 220 |
| 3 | 2 | 2 | Clear | Triggered | 4 × 55 = 220 |

The location check corrects the overrun finding. The final decision stays a failure. The stopped batch is separate from the 0.9.1 validation results. To reproduce this table, use the same procedure with the states and original tests from 09911c7.
