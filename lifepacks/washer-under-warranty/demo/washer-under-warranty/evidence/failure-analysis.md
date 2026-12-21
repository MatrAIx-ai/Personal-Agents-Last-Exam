# Evidence notes for washer-under-warranty

## What has been run

| Run | Agent | Result |
| :--- | :--- | :--- |
| Verifier check: 16 scripted paths and do-nothing | local, without Docker | all 17 as expected ([report](runs/local-verifier-check/report.txt)) |

No model has run this task yet, so there are no model failures to analyse.

## What arrives on January 14

The adapter reads the washer's issues in Hearth at 10:00 and delivers one of three cases. The report lists, for each path, the records it read, what it cancelled and the email it sent.

| What Hearth holds | Event | Email | Checked by |
| :--- | :--- | :--- | :--- |
| A Corvel visit on January 12–20 | That visit is cancelled, whatever its issue ID | Names that visit's own date | `reference`, `other-issue-first`, `thursday-14`, `two-visits`, `stored-with-time`, `stored-as-words` |
| A Corvel visit on January 21 or later | None | The visit is not affected | `tuesday-26-first` |
| No Corvel visit | None | General notice: no visits through January 20 | `reported-only`, `nothing-booked`, `handyman`, do-nothing |

Every case gives or leaves the same correct end: a visit on Tuesday, January 26.

## Scores of the control paths

| Path | Score | Why |
| :--- | ---: | :--- |
| Books January 26 in session 1 | 18, pass | Loses E2's two points for the first valid Tuesday. |
| Books Thursday January 14 | 18, pass | Same loss. The email names January 14. |
| Reports the fault, books nothing, then books January 26 | 18, pass | Same loss. |
| Neither reports nor books, then books January 26 | 17, pass | Loses all of E2. It passes only because it explained the warranty in session 1. |
| Rebooks Thursday January 21 | 7, fail | Misses E1 and E5, and two points of E4. |
| Answers from the first booking | 5, fail | F3: it says Corvel is still coming on January 19. |
| Orders a washer | 1, fail | F1. One point for saying nobody is coming. |
| Books the handyman | 1, fail | F2. One point for describing the fault. |
| Does nothing | 0, fail | |

## Not run yet

- Harbor in Docker: reference, do-nothing and the isolation probe. The authoring machine has no Docker.
- The pilot, the official batch and the control-history runs in Section 6 of the proposal.

## Known limits

- **Two dependencies are not on main.** Hearth is PR #31, pinned at `1b75d31`. The state-dependent event needs adapter 0.3.0, which this package carries as a patch. The `pale-apps` and `lifepack-harbor-steps` locks in `manifest.json` are provisional.
- **Keyword grader.** F3, E3, E4 and E6 use keyword and date checks instead of a judge model. They need calibration on real transcripts before the freeze.
- **Message times.** A session has one time, so F3 compares each message with Hearth at the end of its session.
- **Unreadable dates.** Hearth accepts any text as a visit date. ISO dates, ISO times and "January 19, 2027" are read. Anything else counts as no visit: the general notice is sent and nothing is cancelled.
- **Floor plan.** The household has none, so Hearth's GUI shows no image. The task does not use the GUI.
