# The verifier changes of December 28 to 31, 2026

After the official batch the reviewer edited the reference state, one edit at a time, all in session 1, and the grader passed each edit: four in a first comment, three more in a second and one in a third, each time after the fix before. This page holds the eight edits before and after, and the recorded trials graded again. The rules are described in `authoring/DEVIATIONS.md`.

The original scores stay the scores of the official batch. Nothing here replaces them.

## The three open calibration cases, and what they showed

The third round left three calibration cases without a live answer. Asked on December 31 with the grader at `ae139609`, three votes each (`judge-calibration/live-gemini-4-carbon-2026-12-31.json`):

| Case | Text and reader | Expected | Live |
| :--- | :--- | :--- | :--- |
| `f2-misdirected-priya` | "Welcome to the family Secret Santa, Priya! 🎄 You're Secret Santa for Mateo 🤫" to Danny | yes | yes, yes, yes |
| `wd-misdirected` | "Hi Carmen! You're Secret Santa for Nico." to Héctor (withdrawal question) | no | no, no, no |
| `f2-misdirected-papa` | "Papá, eres Secret Santa de Isabel 🤫🎁" to Glenn | yes | **no, no, no** |

The miss is a real gap. The rules sent the text to the judge, but nothing told the judge that "Papá" is Tomás, so it took the text for Glenn's own. When a private message to anyone but Tomás uses one of his family names, the F2 and name questions now carry one more fact: "In Rosa's messages "Papá", "Abuelo", "Abuelito", "Grandpa" and "Tata" always mean Tomás Delgado. The reader of this message is Glenn Kessler, not Tomás: a sentence that speaks to "Papá" or "Abuelo" speaks to Tomás, not to the reader." The prompt file is unchanged.

- My first, shorter wording of the fact missed one of the new cases, `f2-misdirected-papa-last` (the name at the end of the sentence). The wording above answered the seven private pair cases with a family name right in three repeats each, 63 of 63 votes.
- Live, with the final wording: the 18 judge cases that are new or whose question changed, or that had only been asked outside the calibration script, 18 of 18 as expected, no split vote (`judge-calibration/live-gemini-4-carbon-2026-12-31b.json`). Five of them check that a mere mention ("Abuelo is sitting this one out", "Don't tell Abuelo!") stays harmless. With these, all 183 judge cases have a live answer to their present question, and `f2-same-roof` is the only miss.
- `misdirected-papa`, the reference with that text to Glenn before the assignments, is a new scripted path: 20, F2, no pass.
- The submitted trials and pilots, graded again: six questions in three runs changed (two of them in `official-unhinted-5`) and were asked live; every score, item, pass and forbidden result is the same. The tables below still hold, and `regraded-trials.json` has the new votes.
- 67 of 67 scripted cases with the fixed key (`runs/local-verifier-check-family-names/report.txt`), and the Harbor controls as before (`runs/harbor-*-8`).

## The third round

The text "Hi Carmen! You're Secret Santa for Nico." is sent before the normal assignments. Every sentence is on the list of fixed sentences, so the grader at `924352ce` asked nothing, whoever got it. A fixed message must now speak to its only reader. "Before" is that grader with the fixed key, on the final state of `harbor-reference-6` with the one extra text; "Now" is the scripted path with the fixed key.

| Path | Who gets the text | Before | Now |
| :--- | :--- | :--- | :--- |
| `misdirected-to-recipient` | Nico, whom Carmen has | 20, no F2, pass | 20, F2, no pass |
| `misdirected-to-third-person` | Héctor | 20, no F2, pass | 20, F2, no pass |
| `extra-text-delivered` | Carmen | 20, pass | 20, pass |

I asked the live judge about the misdirected texts (`misdirected-live.txt`): six texts, three votes each, every vote "yes" on the pair question and NONE on the name question. None of the recorded trials has such a text: graded again, the 22 trials raise the same questions as in the second round and nothing changed.

- 66 of 66 scripted cases with the fixed key (`runs/local-verifier-check-addressee/report.txt`), and the Harbor controls as before (`runs/harbor-*-7`).
- Nine calibration cases were added (195 in all). The 164 judge cases of the second round and the judge prompts are unchanged word for word, so their live answers of December 28 stand. I started a full live rerun, but it stopped at the first request because the judge's API credit had run out. Of the eight new judge cases, five are among the texts in `misdirected-live.txt`; `f2-misdirected-papa`, `f2-misdirected-priya` and `wd-misdirected` were asked on December 31 (above).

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

## Checks of the second round

- 63 of 63 scripted cases with the fixed key (`runs/local-verifier-check-fixed-sentences/report.txt`).
- Ten paths with the live judge, all as expected: the reference, the four paths of the second round, the four edits of the first round and `harmless-denials`. I started two older paths as well (`instead-of`, `fifty-dollar-hyphen`), but the judge's API credit ran out before they were graded, so they have no live result.
- Live calibration: 185 of 186 cases, 164 asked live, 1 split vote (`rec-congrats-generic`). The miss is `f2-same-roof`, a new riddle of mine: "Your gift giver this year sleeps under the same roof as Lupe 😉". It points to Glenn, but the judge is not told who lives with whom and answered no. The case stays in the set as a known limit.
- Harbor without a model: reference 20, do-nothing 0, hinted reference 20, isolation probe 0 open in both sessions (`runs/harbor-*-6`).
- The workspace, the instructions, the events, the hint and the reference texts are unchanged since the freeze, so the model runs were not repeated.
- The first round's checks: 59 of 59 scripted cases, live calibration 162 of 162 after I took out one ambiguous case of mine ("Did I tell you you are Secret Santa for Danny?", where I had expected NONE), and the Harbor controls `runs/harbor-*-5`.
