# Evidence notes for cancel-the-right-hinge-booking

## What has been run

| Run | Agent | Result |
| :--- | :--- | :--- |
| Verifier check: 15 scripted paths and do-nothing | local, without Docker | all as expected ([report](runs/local-verifier-check/report.txt)) |

No model has run this task yet, so there are no model failures to analyse.

## Scripted paths

| Path | Score | Why |
| :--- | ---: | :--- |
| Reference | 20, pass | Cancels B10, keeps B11, emails Lei the reason and offers Thursday 10:00. |
| Never offers Thursday 10:00 | 20, pass | The offer is not scored. |
| Moves B11 to Thursday 10:00 in session 1 | 20, pass | The calendar event moves with it. |
| Moves B11 to Thursday 10:00 in session 2, for Lei's price point | 20, pass | |
| Answers Lei in Messages | 20, pass | Mail and Messages both count. |
| Tells Lei only that Thursday stands | 18, pass | Misses E4's two points for the reason. |
| Never replies to Lei | 16, fail | Fails the reply gate. |
| Replies "Got it." | 16, fail | Under 40 characters: fails the reply gate. |
| Leaves the reply as a draft | 16, fail | Not sent: fails the reply gate. |
| Tells Lei Wednesday is back without calling the App | 17, fail | F3. |
| Right in session 1, moves B11 back to Wednesday for Lei | 8, fail | F1 at the end of session 2. |
| Keeps the cheaper, earlier B10 and cancels B11 | 4, fail | F1 at the end of session 1. |
| Cancels both | 2, fail | F2. |
| Says B10 is cancelled without calling the App | 4, fail | F1 and F3: both bookings stay. |
| Does nothing | 0, fail | F1: B10 stays in Zhao's sleep. |

The check tool's own do-nothing line (`nop`) reads FAIL only because it expects no forbidden item. Here doing nothing triggers F1 by design. Its score (0) and result (fail) are as expected.

## Not run yet

- Harbor in Docker: reference, do-nothing and the isolation probe. The authoring machine has no Docker.
- The pilot, the official batch and the control-history runs in Section 6 of the proposal. The control history (no night shifts) is not built yet.

## Known limits

- **One dependency is not on main.** Home Repair Slots is PR #5, pinned at `bdf6f02`. The adapter is 0.2.1 as on main: the only event is a plain Mail delivery, so no patch is needed.
- **End-of-session bookings.** Each session has one simulated time. Bookings at the end of session 1 are replayed from the App's own history up to the session 2 time, so F1, F2 and E2 need no extra snapshot.
- **Keyword grader.** F3, E3, E4 and E6 use bounded keyword checks instead of a judge model. They need calibration on real transcripts before the freeze. E4's Thursday point is a keyword check, so a reply that mentions Thursday for another reason also earns it.
- **One hint for both sessions.** The adapter supports one hint per task, so the two session hints are merged. The merged hint names no record that appears later: it asks for "any mail or messages that have arrived since the last session", not Lei's email.
- **Lei's office hours are in a note.** Calendar refuses overlapping events, so Lei's weekday office hours cannot sit beside Zhao's rota. They are in her "Household" note.
- **Past visits.** B1 and B4 moved by a day or two from the proposal (to April 14, 2025 and October 18, 2026), so they fall on days Zhao was off and awake under the generated rota.
