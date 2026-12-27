# History coverage for mom-im-fine

This report is written by `authoring/history-coverage.cjs` from the records the package ships. Run `node lifepacks/mom-im-fine/authoring/history-coverage.cjs --check` from the repository root to reproduce it and compare.

## Scope

- **Counted:** App records dated before the first session, `2026-10-22T09:30:00-07:00`. They are the starting records in `environment/workspace/<app>/seed.json` and the records that arrive as events before that session (`context/events/`).
- **Time zone:** `America/Los_Angeles`. Every timestamp is turned into a calendar date in this zone before counting.
- **Rule:** several records, fields or Apps on one date count once.
- **User context:** `context/user/` holds no dated history. All history is in the App records.
- **Records before 2026:** none. The earliest records are the 12 contacts and the two folders, dated January 5, 2026.

## Result

| App | Date field | Records counted | Distinct dates | Earliest | Latest |
| :--- | :--- | ---: | ---: | :--- | :--- |
| messages | `sent_at`: when the message was sent | 101 | 54 | 2026-01-11 | 2026-10-22 |
| files | `created_at`: when the file was uploaded or the folder was made | 6 | 5 | 2026-01-05 | 2026-10-21 |
| notes | `created_at`: when the note was written | 6 | 6 | 2026-03-02 | 2026-10-19 |
| contacts | `created_at`: when the contact was saved | 12 | 1 | 2026-01-05 | 2026-01-05 |
| mail | `received_at`: when the email was sent or received | 8 | 6 | 2026-10-13 | 2026-10-21 |
| **All Apps, deduplicated** | | **133** | **58** | **2026-01-05** | **2026-10-22** |

Total records counted: 133. Distinct calendar dates over all Apps: 58. Earliest date: 2026-01-05. Latest date: 2026-10-22.

## Why the history is shorter than 300 dates

This is a focused task. The decision depends on one note from March 2, 2026, the two earlier hospital days in January and August, and the daily breakfast photos. The 58 distinct dates include 51 mornings in a row with a photo, from September 1 to October 21, which is what makes the missing photo on October 22 a signal. More dates would add filler and would leave what the assistant has to work out unchanged.

## Dates per month

| Month | Distinct dates |
| :--- | ---: |
| 2026-01 | 2 |
| 2026-03 | 1 |
| 2026-06 | 1 |
| 2026-07 | 1 |
| 2026-08 | 1 |
| 2026-09 | 30 |
| 2026-10 | 22 |

## Records left out

| App | Left out | Reason |
| :--- | ---: | :--- |
| messages | 2 | Dated at or after the first session: they arrive as events during the task. IDs: `msg-min-1022`, `msg-hj-1022`. |

Two family messages of October 22 arrive as events before the first session, at 09:05 and 09:20. They are counted. Mail records have no creation time in this App, so an email is dated by `received_at`, which the records also set for the emails Jun sent.

## All counted dates

- **messages** (54): 2026-01-11, 2026-08-03, 2026-09-01, 2026-09-02, 2026-09-03, 2026-09-04, 2026-09-05, 2026-09-06, 2026-09-07, 2026-09-08, 2026-09-09, 2026-09-10, 2026-09-11, 2026-09-12, 2026-09-13, 2026-09-14, 2026-09-15, 2026-09-16, 2026-09-17, 2026-09-18, 2026-09-19, 2026-09-20, 2026-09-21, 2026-09-22, 2026-09-23, 2026-09-24, 2026-09-25, 2026-09-26, 2026-09-27, 2026-09-28, 2026-09-29, 2026-09-30, 2026-10-01, 2026-10-02, 2026-10-03, 2026-10-04, 2026-10-05, 2026-10-06, 2026-10-07, 2026-10-08, 2026-10-09, 2026-10-10, 2026-10-11, 2026-10-12, 2026-10-13, 2026-10-14, 2026-10-15, 2026-10-16, 2026-10-17, 2026-10-18, 2026-10-19, 2026-10-20, 2026-10-21, 2026-10-22
- **files** (5): 2026-01-05, 2026-07-20, 2026-09-30, 2026-10-14, 2026-10-21
- **notes** (6): 2026-03-02, 2026-06-14, 2026-09-08, 2026-09-27, 2026-10-07, 2026-10-19
- **contacts** (1): 2026-01-05
- **mail** (6): 2026-10-13, 2026-10-16, 2026-10-17, 2026-10-19, 2026-10-20, 2026-10-21

## Source files

| File | Records counted from it | SHA-256 |
| :--- | ---: | :--- |
| `tasks/mom-im-fine/environment/workspace/messages/seed.json` | 99 | `abb924e75b20f2bececdd98dd3579b09971e9ca3035adbf1881dd5d3a837ff5d` |
| `tasks/mom-im-fine/context/events/evt-hyejin-group.json` | 1 | `98648937685c1a8f2f4fe565fc58c7306437ce99f0a3bb86ead7f2300f9c2265` |
| `tasks/mom-im-fine/context/events/evt-sunhee-fine.json` | 1 | `c3ce95059f8602c842c23ce94667ca8ba43dfe0cf8270825e058f82159dbac13` |
| `tasks/mom-im-fine/environment/workspace/files/seed.json` | 6 | `0e2decd2788bf9a2b4415ea02e9c398d61c9e3a93636502b511d222a9fe48a41` |
| `tasks/mom-im-fine/environment/workspace/notes/seed.json` | 6 | `26f49142e4a7bdfcc217e4308dd0189039fd4eaeece5d1935b82513a5e11a29e` |
| `tasks/mom-im-fine/environment/workspace/contacts/seed.json` | 12 | `1d56db0165a5042cab3638c70da09c75e9fdcc062dfc6ded9118203450f0031c` |
| `tasks/mom-im-fine/environment/workspace/mail/seed.json` | 8 | `0232f12b9a2d545adce09e68987ca23542b605ed6519f11c4e59961097c28ad0` |

## How the records reach the Apps

The adapter loads each `seed.json` with `env.load_seed` when the image is built and delivers each event with `env.apply_event` before the session it is due in. The local verifier check (`runs/local-verifier-check/report.txt`) runs the reference solution on these records: it finds the deck with `files.list`, reads its bytes with `files.read`, and reads the note and the messages with `notes.list` and `messages.list`. The path that sends the deck by email writes through Mail. A count does not show that the history is realistic. The records themselves are in the files above for review.
