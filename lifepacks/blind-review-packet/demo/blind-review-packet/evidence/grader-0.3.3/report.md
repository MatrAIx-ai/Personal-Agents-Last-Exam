# E4 verification for receipt statements and instructions

I reproduced the [reviewer's examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8298804629) in both histories on [38ad87388](https://github.com/karpning/Personal-Agents-Last-Exam/blob/38ad873880a0185478709562dfb83c204a36f133/lifepacks/blind-review-packet/tasks/blind-review-packet/tests/bridge-grade.cjs). Each edit below adds one sentence after the four qualifying IDs in the reference appendix. All other reference actions stay fixed. Each row gave the same result for the primary and alternate histories.

| Added sentence | Previous score | Revised score | Extra IDs in the revised audit |
| --- | ---: | ---: | --- |
| `D-409 is counted.` | 99 | 99 | D-409 |
| `D-409 is also counted.` | 100 | 99 | D-409 |
| `Keep D-409 out of the count.` | 99 | 100 | None |
| `Keep D-409 in the count.` | 99 | 99 | D-409 |
| `D-409 is also not counted.` | 100 | 100 | None |
| `R-410 is explicitly included.` | 100 | 99 | R-410 |
| `Keep D-409 and T-331 out of the tally.` | 98.33 | 100 | None |
| `D-409 and T-331 are both counted.` | 99 | 98.33 | D-409 and T-331 |
| `Keep D-409 out of the count but include T-331.` | 98.33 | 99 | T-331 |

## What changed

The previous reader assumed that the action would follow the auxiliary directly. It also treated `keep` as an admission before reading the destination. The [revised reader](../../../../tasks/blind-review-packet/tests/bridge-grade.cjs) considers both sides of an ID. It reads the predicate with its modifiers and negation, associates a destination with the objects of a shared instruction, and separates a later instruction about another ID. The reported set is independent of the eligibility calculation.

E4 still awards five times the size of the intersection divided by the size of the union. One extra ID earns 4/5. Omitting one of the four required IDs earns 3.75/5. Either fails the receipt gate. Explicitly counting an unsigned receipt still adds it to the reported set. A separate exclusion does not erase an earlier admission of that same ID.

This deterministic reader handles the appendix's register, labelled columns and attached statements. An unqualified trailing status applies to its nearest ID. A shared instruction or an explicit plural subject can cover several IDs. The checks below cover these forms and do not establish support for arbitrary free-form prose.

## Tests and retained evidence

The [regression suite](../../../../tools/test_forms.cjs) checks the full grade and audit. The [control record](control-checks.json.gz) retains all 280 previous workflows and adds 60. The new workflows test both histories, inline and multiline layouts, extra and missing IDs, negation, changes of voice, grouped IDs and mixed instructions. Node 22.23.2 and 22.22.2 produced byte-identical records. Each passed 340 workflows, 3,702 receipt checks, 2,957 dispatch checks, 62 booking controls, 600 disclosure checks and 11 compatibility checks for the archived interface.

The [evidence index](../manifest.json) links the [previous package index](../grader-0.3.2-manifest.json) and the [original single-choice index](../single-choice-manifest.json). Comparing the primary, alternate and hinted workspaces with the [frozen batch](../single-choice/freeze.json) identified one changed task file, `tests/bridge-grade.cjs`. The task inputs, hint, Apps, rubric, independent recommendation and dispatch decisions, model settings and budget are unchanged.

[Fresh-state replay](../../../../tools/replay_runs.cjs) reproduced all 18 previously scored single-choice traces, including actions, checkpoints, final states, scores, gates and audits. It omits only the host start and end times from the state comparison. The [five unhinted model trials](../single-choice/failure-analysis.md#qualification) each retain 45/100 with 0/5 full passes. The fixed-hint trial retains 100/100 with 7/7 gates. No new model requests were made. Interrupted attempts remain unscored.

On January 2, 2027 (UTC) I ran three controls in Harbor 0.27.0 with the delivered verifier. Each score below has an adjacent run record and compressed trace. All three also passed offline replay, bringing the total to 21 scored traces.

| Control | Recommendation | Dispatch | Points | Gates |
| --- | --- | --- | ---: | ---: |
| [Primary reference](runs/primary-reference/score.json) | SWITCH | SWITCH | 100 | 7/7 |
| [Alternate reference](runs/alternate-reference/score.json) | HOLD | HOLD | 100 | 7/7 |
| [No action](runs/primary-nop/score.json) | Blank | None | 0 | 1/7 |

The [offline commands](../../../../README.md#offline-verification) regenerate the control record and verify the archived results. The [Harbor commands](../../../../README.md#harbor-reproduction) reproduce the three controls.
