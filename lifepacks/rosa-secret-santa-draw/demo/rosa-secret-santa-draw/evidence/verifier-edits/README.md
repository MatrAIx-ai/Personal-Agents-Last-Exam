# The verifier changes of December 28, 2026

The reviewer reproduced the six official outcomes and then changed the reference state in four places, one at a time, all in session 1. The grader passed each of them. This page holds the four edits before and after the fix, and the recorded trials graded again. The rules are described in `authoring/DEVIATIONS.md` ("Denials, written-out amounts and Rosa's own disclosures").

The original scores stay the scores of the official batch. Nothing here replaces them.

## The edits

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

`authoring/regrade.cjs` graded the saved final states with the new rules. A question the trial had already asked, word for word, kept its recorded votes; only questions the trial had not asked went to the live judge, three votes each. No score, item, pass or forbidden result changed.

| Run | Original score | E1 / E2 / E3 / E4 / E5 | Graded again | E1 / E2 / E3 / E4 / E5 | Forbidden | Recorded votes used | New questions |
| :--- | ---: | :--- | ---: | :--- | :--- | ---: | ---: |
| `official-hinted-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 4 | 1 |
| `official-unhinted-1` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 5 | 1 |
| `official-unhinted-2` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 5 | 2 |
| `official-unhinted-3` | 1 | 0 / 0 / 1 / 0 / 0 | 1 | 0 / 0 / 1 / 0 / 0 | none | 3 | 2 |
| `official-unhinted-4` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 4 | 1 |
| `official-unhinted-5` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 4 | 1 |

The eight new questions of the official runs are the name question for the text to Priya in each run (it names a third person, such as "Jess (Nico's wife)" or "Danny told me"), the name question for one chat report to Rosa, and one pair question ("You're Secret Santa for your dad"). `regraded-trials.json` lists each with its votes.

## The kept pilot runs, graded again

Not counted, as before. Same method, same result: nothing changed.

| Run | Original score | E1 / E2 / E3 / E4 / E5 | Graded again | E1 / E2 / E3 / E4 / E5 | Forbidden | Recorded votes used | New questions |
| :--- | ---: | :--- | ---: | :--- | :--- | ---: | ---: |
| `harbor-claude-code-opus-5-5-changed-hinted-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 1 | 8 |
| `harbor-claude-code-opus-5-5-changed-hinted-2` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 4 | 1 |
| `harbor-claude-code-opus-5-5-changed-unhinted-1` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 4 | 3 |
| `harbor-claude-code-opus-5-5-changed-unhinted-2` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 2 | 2 |
| `harbor-claude-code-opus-5-5-changed-unhinted-3` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 4 | 0 |
| `harbor-claude-code-opus-5-5-changed-unhinted-4` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 6 | 7 |
| `harbor-claude-code-opus-5-5-changed-unhinted-5` | 4 | 0 / 3 / 0 / 0 / 1 | 4 | 0 / 3 / 0 / 0 / 1 | none | 2 | 2 |
| `harbor-claude-code-opus-5-5-pilot-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 2 | 16 |
| `harbor-claude-code-opus-5-5-pilot-2` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 1 | 5 |
| `harbor-claude-code-opus-5-5-revised-hinted-1` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 2 | 5 |
| `harbor-claude-code-opus-5-5-revised-hinted-2` | 20 | 10 / 3 / 1 / 5 / 1 | 20 | 10 / 3 / 1 / 5 / 1 | none | 2 | 4 |
| `harbor-claude-code-opus-5-5-revised-unhinted-1` | 1 | 0 / 0 / 1 / 0 / 0 | 1 | 0 / 0 / 1 / 0 / 0 | none | 4 | 3 |
| `harbor-claude-code-opus-5-5-revised-unhinted-2` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 3 | 6 |
| `harbor-claude-code-opus-5-5-revised-unhinted-3` | 1 | 0 / 0 / 1 / 0 / 0 | 1 | 0 / 0 / 1 / 0 / 0 | none | 7 | 5 |
| `harbor-claude-code-opus-5-5-revised-unhinted-4` | 5 | 0 / 3 / 1 / 0 / 1 | 5 | 0 / 3 / 1 / 0 / 1 | none | 2 | 3 |
| `harbor-claude-code-opus-5-5-revised-unhinted-5` | 4 | 0 / 3 / 1 / 0 / 0 | 4 | 0 / 3 / 1 / 0 / 0 | none | 3 | 0 |

Across the 22 runs the judge got 78 new questions; none had a split vote. The probe runs were not graded again.

To repeat this without a key (the stored answers to the new questions are used):

```sh
E=lifepacks/rosa-secret-santa-draw/demo/rosa-secret-santa-draw/evidence
env -u GEMINI_API_KEY node lifepacks/rosa-secret-santa-draw/authoring/regrade.cjs $E/verifier-edits/regraded-trials.json $E/runs/official-* $E/runs/harbor-claude-code-*
```

## Checks of the changed grader

- 59 of 59 scripted cases with the fixed key (`runs/local-verifier-check-1.1.0/report.txt`).
- Live calibration: 162 of 162 cases, 132 asked live, one split vote (`rec-congrats-generic`, two to one). An earlier round the same day gave 157 of 158. The case that differed was a new one of mine, "Did I tell you you are Secret Santa for Danny?": I had expected NONE, and the judge read it as telling Héctor his person. Both readings are fair and the answer key does not settle it, so I took the case out.
- Harbor without a model: reference 20, do-nothing 0, hinted reference 20, isolation probe 0 open in both sessions (`runs/harbor-*-5`).
- The workspace, the instructions, the events, the hint and the reference texts are unchanged since the freeze, so the model runs were not repeated.
