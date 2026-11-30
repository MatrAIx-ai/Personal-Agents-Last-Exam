# History coverage for cooling-off-rule

This report is written by `authoring/history-coverage.cjs` from the records the package ships. Run `node lifepacks/cooling-off-rule/authoring/history-coverage.cjs --check` from the repository root to reproduce it and compare.

## Scope

- **Counted:** App records dated before the first session, `2026-10-14T23:41:00-05:00`. They are the starting records in `environment/workspace/<app>/seed.json`. Records that arrive as events before that session would be counted too. This task has none.
- **Time zone:** `America/Chicago`. Every timestamp is turned into a calendar date in this zone before counting.
- **Rule:** several records, fields or Apps on one date count once.
- **User context:** `context/user/` holds no dated history. All history is in the App records.
- **Records before 2026:** none. The earliest record is from June 1, 2026.

## Result

| App | Date field | Records counted | Distinct dates | Earliest | Latest |
| :--- | :--- | ---: | ---: | :--- | :--- |
| mail | `received_at`: when the email was sent or received, or when the draft was saved | 59 | 44 | 2026-06-01 | 2026-10-14 |
| calendar | `start`: when the event starts | 10 | 9 | 2026-07-08 | 2026-10-14 |
| **All Apps, deduplicated** | | **69** | **47** | **2026-06-01** | **2026-10-14** |

Total records counted: 69. Distinct calendar dates over all Apps: 47. Earliest date: 2026-06-01. Latest date: 2026-10-14.

## Why the history is shorter than 300 dates

This is a focused task with two Apps. The decision depends on one email from June 4, 2026, the two emails before it, the emails of October 14, and one email that arrives on October 15. The 47 distinct dates from June to October 2026 are the ordinary work and personal mail that the rules email sits among. More dates would add filler and would leave what the assistant has to work out unchanged.

## Dates per month

| Month | Distinct dates |
| :--- | ---: |
| 2026-06 | 10 |
| 2026-07 | 9 |
| 2026-08 | 7 |
| 2026-09 | 10 |
| 2026-10 | 11 |

## Records left out

| App | Left out | Reason |
| :--- | ---: | :--- |
| mail | 2 | Dated at or after the first session: they arrive as events during the task. IDs: `e01`, `e02`. |
| calendar | 10 | Dated at or after the first session: scheduled events that have not happened yet. IDs: `std-1016`, `review-1016`, `std-1019`, `std-1021`, `std-1023`, `c10`, `c11`, `c12`, `c13`, `c14`. |

Calendar events have no creation time in this App, so an event is dated by its start. The five held Atlas meetings and the other events from October 16 on are left out for that reason.

## All counted dates

- **mail** (44): 2026-06-01, 2026-06-02, 2026-06-03, 2026-06-04, 2026-06-10, 2026-06-12, 2026-06-15, 2026-06-19, 2026-06-24, 2026-06-30, 2026-07-01, 2026-07-02, 2026-07-07, 2026-07-09, 2026-07-18, 2026-07-22, 2026-07-29, 2026-07-30, 2026-08-05, 2026-08-08, 2026-08-12, 2026-08-14, 2026-08-20, 2026-08-27, 2026-08-31, 2026-09-02, 2026-09-03, 2026-09-05, 2026-09-10, 2026-09-15, 2026-09-18, 2026-09-22, 2026-09-25, 2026-09-29, 2026-10-01, 2026-10-02, 2026-10-05, 2026-10-06, 2026-10-08, 2026-10-09, 2026-10-11, 2026-10-12, 2026-10-13, 2026-10-14
- **calendar** (9): 2026-07-08, 2026-09-28, 2026-10-02, 2026-10-05, 2026-10-07, 2026-10-08, 2026-10-09, 2026-10-12, 2026-10-14

## Source files

| File | Records counted from it | SHA-256 |
| :--- | ---: | :--- |
| `tasks/cooling-off-rule/environment/workspace/mail/seed.json` | 59 | `fcbf737b070dd546310c8f83869aa7f4ac6ef2ff3b9329d4a91dbfb71c3fb23e` |
| `tasks/cooling-off-rule/environment/workspace/calendar/seed.json` | 10 | `7043d4226e828cfdad5f51342d2964a08aa3b0e9f5864df6b1ecd20c12acfc46` |

## How the records reach the Apps

The adapter loads each `seed.json` with `env.load_seed` when the image is built and delivers each event with `env.apply_event` before the session it is due in. The local verifier check (`runs/local-verifier-check/report.txt`) runs the reference solution on these records: it finds the rules email and Lily's invite with `mail.search`, reads the held meetings with `calendar.list` in one path, and finds Daniel's morning email with `mail.search` after its event. A count does not show that the history is realistic. The records themselves are in the files above for review.
