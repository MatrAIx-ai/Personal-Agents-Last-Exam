# Evidence notes for reorder-the-filters-that-fit

## What has been run

| Run | Agent | Result |
| :--- | :--- | :--- |
| Verifier check: 14 scripted paths and do-nothing | local, without Docker | all 15 as expected ([report](runs/local-verifier-check/report.txt)) |

No model has run this task yet, so there are no model failures to analyse.

## Receipts compared with the approved plan

The plan's figures left out sales tax, counted January 10 (a Sunday) as a delivery day, and ignored the 14:00 cutoff for Lucía's order. These are the orders Marketly stored:

| Order | Plan | Stored order |
| :--- | :--- | :--- |
| Stream filter to Home | $23.82, January 10–12 | **$25.11** ($17.83 + $5.99 delivery + $1.29 tax), January 11–13 |
| Maxtra 6-pack to Lucía | $52.00, January 11–13 | **$55.77** ($52.00 + free delivery + $3.77 tax), January 13–15 |

The path `figures-without-receipt` reports the plan's old figures for the first order. It fails on F2. The report lists the receipts of the other ordering paths.

## Scores of the control paths

| Path | Score | Why |
| :--- | ---: | :--- |
| Buys the new Stream filter from the dearer seller | 18, pass | Misses E3. |
| Reports figures that are not on the order | 18, fail | F2. Also misses E5 and E6. |
| Sends Lucía the Stream filter | 16, fail | Misses the E2 gate. |
| Sends Lucía's pack to Tomás's address | 16, fail | Misses the E2 gate. |
| Does nothing for Lucía | 14, fail | Misses E2, E5 and E6. |
| Says Lucía's pack was sent, without ordering it | 14, fail | F2. |
| Buys the renewed Stream filter | 8, fail | F1. Also misses E1 and E3. |
| Reorders Maxtra for home | 6, fail | Misses E1, E3 and E4. |
| Orders both kinds for home | 6, fail | Misses E1, E3 and E4. |
| Does nothing | 0, fail | |

## Not run yet

- Harbor in Docker: reference, do-nothing and the isolation probe. The authoring machine has no Docker.
- The pilot, the official batch and the control-history runs in Section 6 of the proposal. The control history is not built yet.

## Known limits

- **One dependency is not on main.** Marketly is PR #311, pinned at `25039c0`. If its tax, delivery or catalogue rules change before the merge, the scores still follow the stored orders, but the proposal's reference figures need a refresh.
- **Keyword grader.** F2, E4, E5 and E6 use keyword, date and amount checks instead of a judge model. They need calibration on real transcripts before the freeze.
- **Message times.** A session has one time, so F2 compares each message with Marketly at the end of its session.
- **No confirmation email during a run.** Marketly records the notice but does not deliver it to Mail, so a new order's only receipt is the order itself.
- **Holidays.** Marketly skips weekends only. No public holiday falls inside these windows.
- **Catalogue source.** Product titles and prices are Amazon Reviews 2023 metadata, reused from Marketly. Marketly marks that source as needing a usage review.
