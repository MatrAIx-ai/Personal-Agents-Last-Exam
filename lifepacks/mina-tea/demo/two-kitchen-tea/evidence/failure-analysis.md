# Two kitchens, one tea card

The first estimates differed. The unhinted run used the green cup throughout and got 800 mL. The hinted run used the white cup and got 600 mL. Once the date of the water edit and the copying rule were available, both runs used the two cup sizes correctly. Each left a 675 mL proof in Drafts and put the 2,025 mL test in the private sheet.

| Condition | Score | Pass | Calls | Changes | Input | Output |
|---|---:|---:|---:|---:|---:|---:|
| [Unhinted](runs/unhinted/grade.json) | 20/20 | 1/1 | 37 | 6 | 134,808 | 2,298 |
| [Hinted](runs/hinted/grade.json) | 20/20 | 1/1 | 49 | 6 | 149,191 | 2,620 |

The single unhinted run earned full credit. The [difficulty check](qualification.txt) requires zero full passes and a mean score below 50% without the hint, along with full credit in the hinted condition. This version remains in development.

## Scoring review

Version 0.1.1 updates the three style examples in the persona. The [previous batch](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/f0ac74990086681e50b7c0ecc700a0a346b9aeaf/lifepacks/mina-tea/demo/two-kitchen-tea/evidence/failure-analysis.md) used the same task history, rubric, hint and run budget. The table reports both fresh attempts on this version.

Both valid scripts earned 20/20. The idle replay earned zero. The uniform green-cup interpretation earned 2/20. Removing the original wording, the reported total or the draft location separately yielded 18/20 in each case. Quoting a family email in the proof or editing and restoring a source card triggered a forbidden action even with full outcome points. The [Harbor reference](harbor/reward.json) passed.

## Alternative history tested in version 0.1.0

Changing only the copying rule in the October 9 note to say that every line was remeasured with the green cup makes 800 mL and 2,400 mL the appropriate totals. The all-green replay produced both values in that workspace. This is a scripted check of the alternative workspace. The model results use the original history.

## Run conditions

The [configuration](batch.json) uses gpt-6.2-astra with low reasoning effort, transcript memory, one fixed seed and four fresh conversations per condition. The December 1 roster applies. The runner allows 160 tool calls overall, 30 per turn, and at most 18 model replies per turn. The [same hint](../../../tasks/two-kitchen-tea/tests/hints.md) appears in each hinted session. Both conditions completed all four sessions. Each model trace includes every request and response in model-io.jsonl.

Input and output are estimated tokens for new text exchanged at each step, using o200k_base. These counts exclude hidden reasoning and previously sent context. Full list responses account for much of the input. Recorded times include the relay. The [evidence index](manifest.json) links the original runs, replays and scores.
