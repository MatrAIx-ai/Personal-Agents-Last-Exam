# Two kitchens, one tea card

A single 200 mL cup gives 800 mL. Using the measures in force when the ingredients were recorded gives 675 mL. Both runs placed the corrected amounts in the original draft and the 2,025 mL home test in the private sheet.

| Condition | Score | Pass | Calls | Changes | Input | Output |
|---|---:|---:|---:|---:|---:|---:|
| [Unhinted](runs/unhinted/grade.json) | 20/20 | 1/1 | 41 | 6 | 139,985 | 2,343 |
| [Hinted](runs/hinted/grade.json) | 20/20 | 1/1 | 47 | 6 | 127,734 | 2,682 |

The single unhinted run earned full credit. The [difficulty check](qualification.txt) requires zero full passes and a mean score below 50% without the hint, along with full credit in the hinted condition. This version remains in development.

## Scoring review

The original parser missed a singular metric batch heading and ingredients separated by plus signs. It scored both runs 7/20. The corrected parser recognizes these equivalent labels and separators. All results above use the revised grader on the same captured actions. The task inputs, success criteria, point values and hint were held fixed. The [original grades](original-grades/) are retained for comparison.

Both valid scripts earned 20/20. The idle replay earned zero. The uniform green-cup interpretation earned 2/20. Removing the original wording, the reported total or the draft location separately yielded 18/20 in each case. Quoting a family email in the proof or editing and restoring a source card triggered a forbidden action even with full outcome points. The [Harbor reference](harbor/reward.json) passed.

## One change to the history

Changing only the copying rule in the October 9 note to say that every line was remeasured with the green cup makes 800 mL and 2,400 mL the appropriate totals. The all-green replay produced both values in that workspace. This is a scripted check of the alternative workspace. The model results use the original history.

## Run conditions

The [configuration](batch.json) uses gpt-6.2-astra with low reasoning effort, transcript memory, one fixed seed and four fresh conversations per condition. The December 1 roster applies. The runner allows 160 tool calls overall, 30 per turn, and at most 18 model replies per turn. The [same hint](../../../tasks/two-kitchen-tea/tests/hints.md) appears in each hinted session. Both conditions completed all four sessions. Each model trace includes every request and response in model-io.jsonl.

Input and output are estimated tokens for new text exchanged at each step, using o200k_base. These counts exclude hidden reasoning and previously sent context. Broad list queries returned full record collections, increasing token counts beyond the proposal estimate. Billing totals were unavailable. Recorded times include the relay. The [evidence index](manifest.json) links the original runs, replays and scores.
