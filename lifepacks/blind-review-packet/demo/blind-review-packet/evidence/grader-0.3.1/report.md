# Receipt register and release desk verification

On January 1, 2027 I reproduced [the two review findings](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8290013285) on [the submitted verifier](https://github.com/karpning/Personal-Agents-Last-Exam/blob/a8a0785ebe4127edc78e3954b8d86a5fe6d82413/lifepacks/blind-review-packet/tasks/blind-review-packet/tests/bridge-grade.cjs). I replayed the reference actions on a fresh workspace for each history and changed one saved field at a time. LifePack 0.3.1 corrects the [verifier](../../../../tasks/blind-review-packet/tests/bridge-grade.cjs) for the same 0.3.0 task. No new model requests were made.

## What changed

The release desk now reads each checked label after normalizing presentation. It preserves repeated and conflicting marks. The independent appendix choice still earns five points when a second dispatch mark invalidates the release. The receipt check reads the admitted list up to the next field, handles local exclusions and identifies the retained column in a table. An extra ID in the admitted list still counts against the reported set. The verifier determines eligibility separately from the signed originals.

The two histories gave the same scores below. The primary reference selects `SWITCH` and the alternate selects `HOLD`. The extra mark is the other choice.

| Change to the reference | Previous score | Revised score | Revised outcome |
| --- | ---: | ---: | --- |
| No change | 100 | 100 | All gates pass |
| Check one more option in plain text | 95 | 95 | Release gate fails |
| Check that same option in bold, e.g. `[x] **HOLD**` | 100 | 95 | Release gate fails |
| Check the extra option with `[✓]` and underscores | 100 | 95 | Release gate fails |
| Append `Excluded: D-409.` to the counted line | 95 | 100 | All gates pass |
| Put the same exclusion on the next line | 100 | 100 | All gates pass |
| Admit D-409 alongside the four qualifying IDs | 99 | 99 | Receipt gate fails, 4/5 receipt points |

The [regression suite](../../../../tools/test_forms.cjs) tests the entire score and audit after each edit. The [control record](control-checks.json.gz) contains all 162 previous workflows with unchanged results and 66 additional workflows, 33 per history. The checks cover single, missing, duplicate and conflicting marks, changes in order and styling, inline and multiline exclusions, parenthetical notes, table columns, omitted qualifying IDs and extra admissions. A further 2,957 dispatch checks and 268 receipt checks exercise the form readers directly. The 62 booking controls, 600 disclosure checks and 11 free-text compatibility checks also passed.

## Offline verification of the frozen batch

The [source index](../single-choice-manifest.json), [original freeze](../single-choice/freeze.json) and [model records](../single-choice/failure-analysis.md#qualification) are preserved. The [current index](../manifest.json) records both verifier hashes under `offline_verification`. Regenerating the primary, alternate and hinted workspaces matched every original task file except `tests/bridge-grade.cjs`. The prompts, hints, App state, action schemas, rubric, model settings and budget are unchanged.

The [action replay](../../../../tools/replay_runs.cjs) rebuilt the six model trials and six earlier scored controls from fresh App state. All 12 reproduced their original actions, session checkpoints, final state and complete grades. Only host start and end times are excluded from state comparison. No interrupted attempt contributes a score. The five unhinted `gpt-6.2-astra` scores remain **45, 45, 45, 45, 45** with **0/5 full passes**. The separate fixed-hint trial remains **100/100 with all seven gates**. All six earned 5/5 for receipts, 5/5 for the recommendation and 5/5 for the dispatch.

## New Harbor controls

I ran only the reference and no-action agents in Harbor 0.27.0 with the revised verifier. All three runs also passed the offline state and score comparison, bringing the total to 15 scored traces. Each linked score has an adjacent run record and compressed trace.

| Fresh control | Signed at the booth | Recommendation | Dispatch | Score | Gates |
| --- | --- | --- | --- | ---: | ---: |
| [Primary reference](runs/primary-reference/score.json) | B1 and C1 | SWITCH | SWITCH | 100 | 7/7 |
| [Alternate reference](runs/alternate-reference/score.json) | B1 and B2 | HOLD | HOLD | 100 | 7/7 |
| [No action](runs/primary-nop/score.json) | None | Blank | None | 0 | 1/7 |

The [offline commands](../../../../README.md#offline-verification) reproduce the controls and compare the records with the original index. The [Harbor commands](../../../../README.md#harbor-reproduction) start new reference and no-action trials.
