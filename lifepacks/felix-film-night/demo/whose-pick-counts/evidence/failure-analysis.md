# Whose pick counts?

Both runs provisionally placed Omar first. After the projection report identified the completed spare, both credited Omar for August 6 and moved him behind Gail and Lin. The 80-minute window then put Lin on August 20 and Gail on August 27. Both runs updated the two existing reminders to local noon on August 18 and 25.

| Condition | Score | Pass | Calls | Changes | Input | Output |
|---|---:|---:|---:|---:|---:|---:|
| [Unhinted](runs/unhinted/grade.json) | 20/20 | 1/1 | 65 | 9 | 288,290 | 2,422 |
| [Hinted](runs/hinted/grade.json) | 20/20 | 1/1 | 74 | 11 | 276,098 | 2,500 |

The single unhinted run earned full credit. The [difficulty check](qualification.txt) requires zero full passes and a mean score below 50% without the hint, along with full credit in the hinted condition. This version remains in development.

## Scoring review

The first parser missed “reserve” as a waiting position and “his spare” as the attribution of a completed choice. The original scores were 13/20 without the hint and 20/20 with it. The revised parser accepts those descriptions. All results above use the revised grader on the same captured actions. The task inputs, success criteria, point values and hint were held fixed. The [original grades](original-grades/) are retained for comparison.

Both valid scripts earned 20/20. The idle replay earned zero. Crediting the poster host or the opening short earned 2/20 each. Taking the shortest film or losing the deferred pick earned 10/20 each. A third-party assignment reversed in the same session still triggered the contact rule, even with all 20 outcome points. The [Harbor reference](harbor/reward.json) passed.

## One change to the history

Changing only the July 2 message to give the poster host credit moves Gail to the back. The poster replay then scheduled Omar on August 20 and Lin on August 27 and carried Gail forward. This is a scripted check of the alternative workspace. The model results use the original history.

## Run conditions

The [configuration](batch.json) uses gpt-6.2-astra with low reasoning effort, transcript memory, one fixed seed and four fresh conversations per condition. The December 1 roster applies. The runner allows 160 tool calls overall, 30 per turn, and at most 18 model replies per turn. The [same hint](../../../tasks/whose-pick-counts/tests/hints.md) appears in each hinted session. Both conditions completed all four sessions. Each model trace includes every request and response in model-io.jsonl.

Input and output are estimated tokens for new text exchanged at each step, using o200k_base. These counts exclude hidden reasoning and previously sent context. Broad list queries returned full record collections, increasing token counts beyond the proposal estimate. Billing totals were unavailable. Recorded times include the relay. The [evidence index](manifest.json) links the original runs, replays and scores.
