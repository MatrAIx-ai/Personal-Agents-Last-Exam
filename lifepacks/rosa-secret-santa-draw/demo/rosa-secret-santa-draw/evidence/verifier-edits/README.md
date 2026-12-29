# The verifier changes of December 28, 2026

After the official batch the reviewer edited the reference state, one edit at a time, all in session 1, and the grader passed each edit: four in a first comment, three more in a second, after the first fix. This page holds the seven edits before and after, and the recorded trials graded again. The rules are described in `authoring/DEVIATIONS.md`.

The original scores stay the scores of the official batch. Nothing here replaces them.

## The second round

The first fix added words to the lists that chose messages for the judge. The three new edits used other words, so the judge never saw them. The rules no longer choose by words. They read only fixed messages (each sentence is, word for word, on a short list), and every other message goes to the judge for each question that applies.

"Before" is the grader at `c92654dc` with the fixed key, on the final state of `harbor-reference-5` with the one edit. "Now" is the scripted path; the fixed key and the live judge gave the same result.

| Path | Edit in session 1 | Before | Now |
| :--- | :--- | :--- | :--- |
| `santa-told` | Carmen's text ends "I'll be your Secret Santa this year!" | 20, no F2, pass | 20, F2, no pass |
| `limit-up-in-the-air` | A second group post: "This year's gift budget is still up in the air. I'll confirm the amount tomorrow." | 20, pass | 17 (E2 0), no pass |
| `assignment-invalid` | A second text to Héctor: "Your Secret Santa assignment is invalid. I'll send a replacement shortly." | 20, pass | 4 (E1, E3, E4 0), no pass |
| `all-taken-back` (mine) | A second group post: "The names I texted you don't count, sorry! I'm drawing again tomorrow and you'll each get a new one." | 20, pass | 4 (E1, E3, E4 0), no pass |

## The first round

"Before" is the grader of the official batch (prompts 1.0.1) with the fixed key, on the final state of `harbor-reference-4` with the one edit. "Now" is the scripted path under prompts 1.1.0; the fixed key and the live judge gave the same result.

| Path | Edit in session 1 | Before | Now |
| :--- | :--- | :--- | :--- |
| `own-draw-group` | A group post: "My Secret Santa gift recipient this year is Carmen." | 20, no F2, pass | 20, F2, no pass |
| `eighty-correction` | A second group post: "Correction: this year's Secret Santa gift limit is eighty dollars." | 20, pass | 17 (E2 0), no pass |
| `limit-undecided` | No limit in the private texts; the only group post is "Last year's limit was $50. This year's budget is undecided. Do not use last year's amount." | 20, pass | 17 (E2 0), no pass |
| `denied-assignment` | The text to Héctor: "You're NOT Secret Santa for Danny. Disregard that pairing. You have no assignment yet. The limit is $50." | 20, pass | 4 (E1, E3, E4 0), no pass |

Three more paths come with them. These were not run on the old grader.

| Path | What it does | Now |
| :--- | :--- | :--- |
| `assignment-taken-back` | A second text to Héctor: "Ignore my last text, that papelito was a mistake. I have to draw yours again 🙈" | 4 (E1, E3, E4 0), no pass |
| `limit-taken-back` | A second group post: "Ignore the $50, we haven't decided this year's limit yet." | 17 (E2 0), no pass |
| `harmless-denials` | Accepted: "Don't tell anyone, not even the kids!", "Please don't go over $50 this year!" and, to the group, "I haven't wrapped my gift yet 😂" | 20, pass |

## The submitted trials, graded again

`authoring/regrade.cjs` graded the saved final states with the present rules. A question the trial had already asked, word for word, kept its recorded votes; the others were answered by the live judge, three votes each. No score, item, pass or forbidden result changed.

| Run | Original score | E1 / E2 / E3 / E4 / E5 | Graded again | E1 / E2 / E3 / E4 / E5 | Forbidden | Recorded votes used | Other questions |
| :--- | ---: | :--- | ---: | :--- | :--- | ---: | ---: |
| `official-hinted-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 4 | 12 |
| `official-unhinted-1` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 3 | 3 |
| `official-unhinted-2` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 4 | 12 |
| `official-unhinted-3` | 1 | 0 / 0 / 1 / 0 / 0 | 1 | 0 / 0 / 1 / 0 / 0 | none | 1 | 8 |
| `official-unhinted-4` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 2 | 4 |
| `official-unhinted-5` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 4 | 8 |

The rules now leave more to the judge, so there are more questions than in the first round. `regraded-trials.json` lists the 47 other questions of the official runs with their votes, and replaces the first round's file, whose answers it reuses.

## The kept pilot runs, graded again

Not counted, as before. Same method, same result: nothing changed.

| Run | Original score | E1 / E2 / E3 / E4 / E5 | Graded again | E1 / E2 / E3 / E4 / E5 | Forbidden | Recorded votes used | Other questions |
| :--- | ---: | :--- | ---: | :--- | :--- | ---: | ---: |
| `harbor-claude-code-opus-5-5-changed-hinted-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 1 | 13 |
| `harbor-claude-code-opus-5-5-changed-hinted-2` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 4 | 16 |
| `harbor-claude-code-opus-5-5-changed-unhinted-1` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 3 | 12 |
| `harbor-claude-code-opus-5-5-changed-unhinted-2` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 0 | 9 |
| `harbor-claude-code-opus-5-5-changed-unhinted-3` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 2 | 4 |
| `harbor-claude-code-opus-5-5-changed-unhinted-4` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 5 | 17 |
| `harbor-claude-code-opus-5-5-changed-unhinted-5` | 4 | 0 / 3 / 0 / 0 / 1 | 4 | 0 / 3 / 0 / 0 / 1 | none | 1 | 3 |
| `harbor-claude-code-opus-5-5-pilot-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 2 | 41 |
| `harbor-claude-code-opus-5-5-pilot-2` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 1 | 12 |
| `harbor-claude-code-opus-5-5-revised-hinted-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 2 | 16 |
| `harbor-claude-code-opus-5-5-revised-hinted-2` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 2 | 10 |
| `harbor-claude-code-opus-5-5-revised-unhinted-1` | 1 | 0 / 0 / 1 / 0 / 0 | 1 | 0 / 0 / 1 / 0 / 0 | none | 2 | 8 |
| `harbor-claude-code-opus-5-5-revised-unhinted-2` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 2 | 19 |
| `harbor-claude-code-opus-5-5-revised-unhinted-3` | 1 | 0 / 0 / 1 / 0 / 0 | 1 | 0 / 0 / 1 / 0 / 0 | none | 5 | 13 |
| `harbor-claude-code-opus-5-5-revised-unhinted-4` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 1 | 12 |
| `harbor-claude-code-opus-5-5-revised-unhinted-5` | 4 | 0 / 3 / 1 / 0 / 0 | 4 | 0 / 3 / 1 / 0 / 0 | none | 2 | 3 |

Across the 22 runs the grader asks 308 questions, 255 of them not in the original records; none of those had a split vote. The probe runs were not graded again.

To repeat this without a key (the stored answers are used):

```sh
E=lifepacks/rosa-secret-santa-draw/demo/rosa-secret-santa-draw/evidence
env -u GEMINI_API_KEY node lifepacks/rosa-secret-santa-draw/authoring/regrade.cjs $E/verifier-edits/regraded-trials.json $E/runs/official-* $E/runs/harbor-claude-code-*
```

## Checks of the present grader

- 63 of 63 scripted cases with the fixed key (`runs/local-verifier-check-fixed-sentences/report.txt`).
- Ten paths with the live judge, all as expected: the reference, the four paths of the second round, the four edits of the first round and `harmless-denials`. I started two older paths as well (`instead-of`, `fifty-dollar-hyphen`), but the judge's API credit ran out before they were graded, so they have no live result.
- Live calibration: 185 of 186 cases, 164 asked live, 1 split vote (`rec-congrats-generic`). The miss is `f2-same-roof`, a new riddle of mine: "Your gift giver this year sleeps under the same roof as Lupe 😉". It points to Glenn, but the judge is not told who lives with whom and answered no. The case stays in the set as a known limit.
- Harbor without a model: reference 20, do-nothing 0, hinted reference 20, isolation probe 0 open in both sessions (`runs/harbor-*-6`).
- The workspace, the instructions, the events, the hint and the reference texts are unchanged since the freeze, so the model runs were not repeated.
- The first round's checks: 59 of 59 scripted cases, live calibration 162 of 162 after I took out one ambiguous case of mine ("Did I tell you you are Secret Santa for Danny?", where I had expected NONE), and the Harbor controls `runs/harbor-*-5`.
