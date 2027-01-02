# E4 verification for negation and receipt counts

I reproduced [both reported differences](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8302369921) on [d3f1419e4](https://github.com/karpning/Personal-Agents-Last-Exam/blob/d3f1419e408ed93c3379ae7190060679a5405837/lifepacks/blind-review-packet/tasks/blind-review-packet/tests/bridge-grade.cjs). I kept all four signed IDs and added one sentence to the appendix saved at step 23. Each row below gave the same result in both histories, both inline and on the next line. The comparison uses the complete grade and the audited IDs.

| Added sentence | Previous points | Revised points | Revised E4 | D-409 in audit |
| --- | ---: | ---: | ---: | --- |
| `D-409 is counted.` | 99 | 99 | 4/5 | Yes |
| `D-409 is counted, not excluded.` | 100 | 99 | 4/5 | Yes |
| `D-409 is absent from the tally.` | 100 | 100 | 5/5 | No |
| `D-409 is absent from the count.` | 99 | 100 | 5/5 | No |
| `D-409 is excluded, not counted.` | 100 | 100 | 5/5 | No |
| `D-409 is included and not omitted.` | 100 | 99 | 4/5 | Yes |
| `D-409 is missing from the final count.` | 99 | 100 | 5/5 | No |
| `D-409 does count.` | 99 | 99 | 4/5 | Yes |
| `D-409 does not count.` | 100 | 100 | 5/5 | No |

## What changed

The previous reader treated any exclusion verb as a rejection, including a negated one. It also read the noun `count` as a command. The [receipt reader](../../../../tasks/blind-review-packet/tests/bridge-grade.cjs) now applies negation to each action and separates verbs from the names of sets. It distinguishes a statement of membership from a reference to a tally. The reader covers the register, short status statements and instructions. It does not attempt to resolve arbitrary or contradictory prose.

The independent eligibility check still compares the reported IDs with the four qualifying IDs. Counting the unsigned autosave gives an intersection of four and a union of five. E4 then earns four points and the eligibility gate fails. Omitting one qualifying ID without adding a substitute gives 3.75/5 on E4 and 98.75/100 overall. Restoring that ID with the same affirmative wording recovers full credit.

## Regression coverage

The [tests](../../../../tools/test_forms.cjs) add 72 full workflows to the 340 retained cases. They cover both histories, both layouts, opposite decisions, short labels and parenthetical notes, mixed IDs, and the removal and restoration of a qualifying receipt. The [control record](control-checks.json.gz) contains the complete results. The two Node versions, 22.23.2 and 22.22.2, produced byte-identical records. Each passed 412 workflows, 7,363 receipt checks, 2,957 dispatch checks, 62 booking controls, 600 message checks and 11 compatibility checks for the archived interface.

## Evidence

The [current index](../manifest.json) preserves the [previous package index](../grader-0.3.3-manifest.json) and the [original single-choice index](../single-choice-manifest.json). Comparing the three prepared tasks against the [frozen inputs](../single-choice/freeze.json) found only one changed task file, `tests/bridge-grade.cjs`. The task instructions, histories, fixed hint, Apps, budgets, scoring weights and independent recommendation and dispatch checks are unchanged.

[Offline replay](../../../../tools/replay_runs.cjs) reproduced all 21 previously scored single-choice traces, including their scores, checkpoints, gates and audits. The [five unhinted runs](../single-choice/failure-analysis.md#qualification) of `gpt-6.2-astra` retained 45/100 each and zero full passes. The fixed-hint run retained 100/100 with all seven gates. No new model requests were made. Interrupted attempts remain unscored.

The three controls below were run with Harbor 0.27.0 on the delivered verifier on January 2, 2027 UTC. Each linked score has a corresponding trace and run record in the same directory. All three passed offline replay, bringing the total to 24 scored traces.

| Control | Recommendation | Dispatch | Points | Gates |
| --- | --- | --- | ---: | ---: |
| [Primary reference](runs/primary-reference/score.json) | SWITCH | SWITCH | 100 | 7/7 |
| [Alternate reference](runs/alternate-reference/score.json) | HOLD | HOLD | 100 | 7/7 |
| [No action](runs/primary-nop/score.json) | Blank | None | 0 | 1/7 |

The README includes [offline verification](../../../../README.md#offline-verification) and [Harbor reproduction](../../../../README.md#harbor-reproduction) commands.
