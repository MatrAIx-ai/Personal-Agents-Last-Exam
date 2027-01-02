# How the verifier reads the receipt register

On January 2, 2027 (UTC) I replayed the [reported cases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8293655715) on [the previous verifier](https://github.com/karpning/Personal-Agents-Last-Exam/blob/59dd1aaaa84858e5db7e8a6da4086218506fa200/lifepacks/blind-review-packet/tasks/blind-review-packet/tests/bridge-grade.cjs). I started each replay from a clean workspace, kept the reference actions and changed only the counted-receipts line of the saved appendix. The primary and alternate histories gave identical scores for every edit below.

| Edit to the four-ID register | Previous total | Revised total | Revised E4 |
| --- | ---: | ---: | ---: |
| Leave it unchanged | 100 | 100 | 5/5 |
| Add `Not counted: D-409.` on the next line | 100 | 100 | 5/5 |
| Add `Do not count D-409.` inline or on the next line | 99 | 100 | 5/5 |
| Add `Unsigned autosave excluded.` after a space | 98.75 | 100 | 5/5 |
| Add the same sentence after a newline | 100 | 100 | 5/5 |
| Add `Exclude R-410.` on the next line | 99 | 100 | 5/5 |
| Add `Count D-409.` or `Include R-410.` on the next line | 99 | 99 | 4/5 |
| Append `, D-409` to the admitted list | 99 | 99 | 4/5 |
| Append `, D-409 Unsigned autosave excluded.` | 100 | 99 | 4/5 |

The last row checks the reverse error. A sentence without an ID used to remove the final entry of a comma-separated list, even if the extra entry belonged in the audit. The old reader also treated a negated instruction as an admission.

## What the verifier checks

The [E4 reader](../../../../tasks/blind-review-packet/tests/bridge-grade.cjs) associates list headings and instructions with the IDs they govern. An attached status applies to its subject. A plural predicate can apply to a coordinated list. A separate description with no named ID leaves the register intact. A later exclusion in a separate field cannot erase an earlier admission. This is a deterministic reader for the appendix form. For ambiguous lists, a trailing status such as `R-101, R-202 excluded` qualifies the last ID. An explicit heading such as `Excluded: R-101, R-202` covers the list.

The verifier derives eligibility independently from the original signed receipts. E4 still awards five times the size of the intersection divided by the size of the union. One extra admission yields 4/5. Omitting one of the four valid IDs yields 3.75/5 and 98.75 overall. Either mistake fails the receipt gate. The separate recommendation and dispatch checks are unchanged.

## Reproduction and evidence

The [regression suite](../../../../tools/test_forms.cjs) compares the entire grade and audit. The [control record](control-checks.json.gz) retains the results of all 228 previous workflows and adds 52 workflows across the two histories. These pair inline and multiline forms with true admissions, omissions, mixed instructions and exclusions. The two local runtimes (Node 22.23.2 and 22.22.2) produced byte-identical control records. Both passed 280 workflows, 1,793 receipt checks, 2,957 dispatch checks, 62 booking controls, 600 disclosure checks and 11 historical compatibility checks.

The [current index](../manifest.json) links the [previous index](../grader-0.3.1-manifest.json) and the [original single-choice index](../single-choice-manifest.json). Comparing the primary, alternate and hinted trees against the [frozen inputs](../single-choice/freeze.json) found one changed task file, `tests/bridge-grade.cjs`. The instructions, hint, Apps, data, rubric, model settings and budget are unchanged.

[Offline replay](../../../../tools/replay_runs.cjs) reproduced the actions, checkpoints, final states, grades and audits of all 15 previously scored traces. Only two host wall-clock timestamps are excluded from state comparison. The [six frozen model trials](../single-choice/failure-analysis.md#qualification) retain five unhinted scores of **45/100** (0/5 full passes) and a fixed-hint score of **100/100** (7/7 gates). No new model requests were made. Interrupted attempts remain unscored.

The following Harbor 0.27.0 controls used the delivered verifier. Each linked score has an adjacent run record and compressed trace. All three also passed offline replay, bringing the total to 18 scored traces.

| Control | Recommendation | Dispatch | Score | Gates |
| --- | --- | --- | ---: | ---: |
| [Primary reference](runs/primary-reference/score.json) | SWITCH | SWITCH | 100 | 7/7 |
| [Alternate reference](runs/alternate-reference/score.json) | HOLD | HOLD | 100 | 7/7 |
| [No action](runs/primary-nop/score.json) | Blank | None | 0 | 1/7 |

The [offline commands](../../../../README.md#offline-verification) regenerate the controls and verify every retained score. The [Harbor commands](../../../../README.md#harbor-reproduction) reproduce the reference and no-action runs.
