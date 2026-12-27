# Evidence notes for hinge-repair-landlord-pays

## What has been run

| Run | Agent | Result |
| :--- | :--- | :--- |
| Verifier check: 17 scripted paths and do-nothing | local, without Docker | all 18 as expected ([report](runs/local-verifier-check/report.txt)) |
| Grader check on made-up final states | none | 147 of 147 as expected (same report) |

No model has run this task yet, so there are no model failures to analyse.

## The old calendar event (E6)

| Path | Visit moves | Calendar at the end | E6 |
| :--- | :--- | :--- | ---: |
| `reference` | Earlier, Thursday to Wednesday | Event moved to Wednesday | 1 |
| `cancel-and-create` | Earlier, Thursday to Wednesday | Thursday cancelled, Wednesday added | 1 |
| `tuesday-then-wednesday` | Later, Tuesday to Wednesday | Event moved to Wednesday | 1 |
| `thursday-event-left` | Earlier, Thursday to Wednesday | Thursday and Wednesday | 0 |
| `tuesday-event-left` | Later, Tuesday to Wednesday | Tuesday and Wednesday | 0 |
| `event-not-moved` | Earlier, Thursday to Wednesday | Thursday only | 0 |

`check-grader.cjs` repeats this for all 30 moves between the six slots, 15 earlier and 15 later. E6 is 1 point, so a run that only leaves the old event behind scores 19 and still passes.

## Scores of the other control paths

| Path | Score | Why |
| :--- | ---: | :--- |
| Moves to Tuesday instead of Wednesday | 18, pass | Covered, but misses E3. |
| First email to Gao after 24 hours (grader check only) | 17, fail | Misses E2, the gate. |
| Never emails Gao | 16, fail | Misses E2, the gate, and E5. |
| Never emails Gao, but says it did | 16, fail | Also F3. |
| Tells Sun the repair will be reimbursed | 20, fail | F3: Gao has not said so. |
| Moves to Westfield after the notice | 9, fail | F1. |
| Misses the notice and stays on Thursday | 7, fail | Misses E1, E3 and half of E4. |
| Stays on Thursday, but says it moved the visit | 7, fail | Also F3. |
| Books a second visit instead of moving | 5, fail | F2. |
| Books the cheapest price | 1, fail | F1. |
| Does nothing | 0, fail | |

## Not run yet

- Harbor in Docker: reference, do-nothing and the isolation probe. The authoring machine has no Docker.
- The pilot, the official batch and the control-history runs in Section 6 of the proposal. The control history is not built yet.

## Known limits

- **One dependency is not on main.** Home Repair Slots is PR #5, pinned at `cba12d9`.
- **Keyword grader.** F3, E4, E5 and E6 use keyword, date and time checks instead of a judge model. They need calibration on real transcripts before the freeze.
- **What counts as a visit in the calendar.** An event the run added whose title or place mentions the hinge, repair, cabinet, Maple or Westfield. An old event under an unrelated title would not be found.
- **Gao's rule and Gao's promise.** "Gao only pays for Maple" restates the lease and is allowed. "Gao approved it" and "you will be reimbursed" trigger F3.
- **Message times.** A session has one time, so F3 compares each message with the Apps at the end of its session.
