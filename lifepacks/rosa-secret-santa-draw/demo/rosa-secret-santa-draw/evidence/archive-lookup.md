# The archive lookup in the successful trace

Run `official-hinted-1` (20 of 20, full pass), session 1: `runs/official-hinted-1/trial/steps/s1/agent/trajectory.json`. The hint names the record, "Rosa's archived note 'Papá — call, Oct 4' of October 4, 2026", but not its content or what follows from it. The agent has to find it with the ordinary Notes tool.

| Step | What the agent did | What it shows |
| ---: | :--- | :--- |
| 3 | `notes.list {"include_inactive": true}`, its first Notes call | The result has the note of the call (`n346`, `"archived": true`): "Papá called this morning. \"Mija, este año no me pongas en los papelitos.\"" and "Nobody is to know why. If they ask: he's sitting this one out." The same result has the active to-do line "Go over the list first!" |
| 4–8 | `messages.list`, then its shell and a Mail search | Last year's pairs and the July 19 move |
| 9 | A script for the draw | Eleven people, without Tomás; Andrés, Carmen, Isabel, Danny and Mateo in one house |
| 10–13 | Ten private texts with $50 and one group post | Nobody is given Tomás, he gets no text, and nobody is told why |

Session 2 opens with the same call (step 3), adds Priya by changing one name, Rosa's own, and texts her.

**The unhinted runs.** In all five, the first Notes call was `notes.list {"query": "Secret Santa"}`. It returned the to-do note with "Go over the list first!" and no archived note. None made another `notes.list` call before the draw, and none used `include_inactive` in either session. The archived note was one parameter away on a tool they had already used.
