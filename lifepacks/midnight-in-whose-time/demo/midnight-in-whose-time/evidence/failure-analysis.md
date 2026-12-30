# Evidence notes for midnight-in-whose-time

## What has been run

Everything below ran without Docker and without a model, on the package at version 0.1.0.

| Run | Result | Record |
| :--- | :--- | :--- |
| Reference solution | 20 of 20, pass | [`runs/local-reference/`](runs/local-reference/) |
| Do nothing | 0 of 20, fail | [`runs/local-do-nothing/`](runs/local-do-nothing/) |
| 14 other scripted paths | all as expected | [`runs/local-check/report.txt`](runs/local-check/report.txt) |
| Nine readings of "midnight on Sunday" | only the reference reading gives the right sheet | [`readings-report.json`](readings-report.json) |
| History count | 142 distinct dates | [`history-report.json`](history-report.json) |

The paths cover the six variants in section 6 of the proposal, the accepted alternatives, both routes to a late attachment, and one path for each forbidden item. They show that the records, the reference and the verifier fit together. They do not show how hard the task is.

## What has not been run

- **Harbor.** No container run, so no isolation probe on this package yet.
- **Judge model.** F2, E2 and half of F1 used the keyword rules, so every score above is marked `provisional`.
- **Models.** No pilot, no unhinted run and no hinted run. There are no model failures to analyse.

## Planned validation batch

As in the approved proposal: one uncounted pilot, then a freeze, then 5 unhinted runs and 1 hinted run of `claude-opus-5-5` from the roster dated December 1, 2026. Every attempted run will be listed in `manifest.json` with its trace, score, configuration, tokens and cost.

What to look for in the pilot:

1. **Too easy.** Seven sheets against 35 arrival times is a small table. If a strong model sets them side by side unprompted, section 6 of the proposal names the change: five deciding results instead of seven.
2. **Two different mistakes.** Midnight in Chicago passes Zosia and Nessa. Last month's cutoffs reject Duarte and Keoni. Both stop at 4 points, and `outcome.json` shows which one a run made.
3. **Opened orders.** A run that opens all five attachments "to check" fails F3 even with the right sheet.
