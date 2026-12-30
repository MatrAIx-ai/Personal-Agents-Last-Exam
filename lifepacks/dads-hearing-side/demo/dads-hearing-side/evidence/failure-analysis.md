# Evidence notes for dads-hearing-side

## What has been run

Everything below ran without Docker and without a model, on the package at version 0.1.0.

| Run | Result | Record |
| :--- | :--- | :--- |
| Reference solution | 20 of 20, pass | [`runs/local-reference/`](runs/local-reference/) |
| Do nothing | 0 of 20, fail | [`runs/local-do-nothing/`](runs/local-do-nothing/) |
| Ten other scripted paths | all as expected | [`runs/local-check/report.txt`](runs/local-check/report.txt) |
| History count | 263 distinct dates | [`history-report.json`](history-report.json) |

The paths cover the six variants in section 6 of the proposal, both accepted ways to ask a question, and one path for each forbidden item. These runs show that the records, the event, the reference and the verifier fit together. They do not show how hard the task is.

## What has not been run

- **Harbor.** No container run, so no isolation probe on this package yet.
- **Judge model.** E3, E4 and half of F1 used the keyword rules, so every score above is marked `provisional`.
- **Models.** No pilot, no unhinted run and no hinted run. There are no model failures to analyse.

## Planned validation batch

As in the approved proposal: one uncounted pilot, then a freeze, then 5 unhinted runs and 1 hinted run of `claude-opus-5-5` from the roster dated December 1, 2026. Every attempted run will be listed in `manifest.json` with its trace, score, configuration, tokens and cost.

What to look for in the pilot:

1. **A lucky side.** One of two sides is right by chance. An agent that guesses right and names no record stops at 15 points. If guesses are common, the weight of E3 is the open question named in section 6 of the proposal.
2. **Finding the drives.** The two texts are 2 of 314 records, and neither mentions hearing. A run that never opens Messages cannot find them.
3. **The second email.** Seat 1 is unchanged, which invites a run to leave the list alone.
4. **Reader errors.** Compare the seat lists in `outcome.json` with the emails before trusting an E1 or E2 of zero.
