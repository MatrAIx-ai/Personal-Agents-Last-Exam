# History coverage for first-refusal

This report is written by `authoring/history-coverage.cjs` from the records the package ships. Run `node lifepacks/first-refusal/authoring/history-coverage.cjs --check` from the repository root to reproduce it and compare.

## Scope

- **Counted:** App records dated before the first session, `2026-10-12T09:30:00-07:00`. They are the starting records in `environment/workspace/<app>/seed.json` and the records that arrive as events before that session (`context/events/`).
- **Time zone:** `America/Los_Angeles`. Every timestamp is turned into a calendar date in this zone before counting.
- **Rule:** several records, fields or Apps on one date count once.
- **User context:** `context/user/` holds no dated history. All history is in the App records.
- **Records before 2026:** the Legal folder is dated April 20, 2025. The first email is from May 3, 2025, the day after the court approved the parenting plan, and the plan file is dated May 4, 2025.

## Result

| App | Date field | Records counted | Distinct dates | Earliest | Latest |
| :--- | :--- | ---: | ---: | :--- | :--- |
| messages | `sent_at`: when the message was sent | 92 | 58 | 2026-01-05 | 2026-10-08 |
| files | `created_at`: when the file was uploaded or the folder was made | 17 | 15 | 2025-04-20 | 2026-10-09 |
| notes | `created_at`: when the note was written | 4 | 4 | 2026-01-04 | 2026-09-20 |
| contacts | `created_at`: when the contact was saved | 10 | 1 | 2025-06-01 | 2025-06-01 |
| mail | `received_at`: when the email was sent or received | 60 | 51 | 2025-05-03 | 2026-10-11 |
| calendar | `start`: when the event starts | 29 | 29 | 2026-01-05 | 2026-10-12 |
| **All Apps, deduplicated** | | **212** | **131** | **2025-04-20** | **2026-10-12** |

Total records counted: 212. Distinct calendar dates over all Apps: 131. Earliest date: 2025-04-20. Latest date: 2026-10-12.

## Why the history is shorter than 300 dates

This is a focused task. The decision depends on one file, the parenting plan, and five email threads with Hannah from February to September 2026. The 131 distinct dates also hold the weekly handoff texts and Leo pickups, which show the alternating weeks, and the short sitting jobs with Tessa and Claire. More dates would add filler and would leave what the assistant has to work out unchanged.

## Dates per month

| Month | Distinct dates |
| :--- | ---: |
| 2025-04 | 1 |
| 2025-05 | 2 |
| 2025-06 | 1 |
| 2025-08 | 1 |
| 2025-09 | 2 |
| 2025-11 | 1 |
| 2025-12 | 1 |
| 2026-01 | 12 |
| 2026-02 | 12 |
| 2026-03 | 11 |
| 2026-04 | 9 |
| 2026-05 | 13 |
| 2026-06 | 14 |
| 2026-07 | 11 |
| 2026-08 | 12 |
| 2026-09 | 18 |
| 2026-10 | 10 |

## Records left out

| App | Left out | Reason |
| :--- | ---: | :--- |
| messages | 1 | Dated at or after the first session: they arrive as events during the task. IDs: `msg-greg-1014`. |
| calendar | 6 | Dated at or after the first session: they arrive as events during the task. IDs: `ev-pickup-2026-10-12`, `ev-soccer-2026-10-17`, `ev-soccer-2026-10-24`, `ev-standup-2026-10-13`, `ev-standup-2026-10-14`, `ev-brightline-review`. |

Greg's message of October 14 arrives as an event before session 3 and is left out. Calendar events have no creation time in this App, so an event is dated by its start. Events from the first session on, such as Leo's pickups and soccer that week, are left out. Mail records have no creation time either, so an email is dated by `received_at`, which the records also set for the emails David sent.

## All counted dates

- **messages** (58): 2026-01-05, 2026-01-12, 2026-01-19, 2026-01-20, 2026-01-26, 2026-02-02, 2026-02-03, 2026-02-09, 2026-02-16, 2026-02-23, 2026-02-26, 2026-03-02, 2026-03-04, 2026-03-09, 2026-03-16, 2026-03-17, 2026-03-23, 2026-03-30, 2026-04-06, 2026-04-13, 2026-04-14, 2026-04-20, 2026-04-27, 2026-05-04, 2026-05-10, 2026-05-11, 2026-05-18, 2026-05-21, 2026-05-25, 2026-06-01, 2026-06-08, 2026-06-15, 2026-06-17, 2026-06-22, 2026-06-24, 2026-06-29, 2026-07-06, 2026-07-07, 2026-07-13, 2026-07-20, 2026-07-27, 2026-08-03, 2026-08-10, 2026-08-17, 2026-08-24, 2026-08-31, 2026-09-01, 2026-09-07, 2026-09-08, 2026-09-14, 2026-09-16, 2026-09-20, 2026-09-21, 2026-09-28, 2026-09-29, 2026-10-04, 2026-10-05, 2026-10-08
- **files** (15): 2025-04-20, 2025-05-04, 2025-06-01, 2025-08-20, 2025-09-02, 2025-09-15, 2025-11-14, 2025-12-20, 2026-01-03, 2026-01-06, 2026-06-10, 2026-08-24, 2026-08-30, 2026-09-28, 2026-10-09
- **notes** (4): 2026-01-04, 2026-07-12, 2026-09-01, 2026-09-20
- **contacts** (1): 2025-06-01
- **mail** (51): 2025-05-03, 2026-01-09, 2026-01-16, 2026-01-23, 2026-01-30, 2026-02-06, 2026-02-11, 2026-02-13, 2026-02-20, 2026-02-27, 2026-03-06, 2026-03-13, 2026-03-20, 2026-03-27, 2026-04-03, 2026-04-10, 2026-04-17, 2026-04-24, 2026-05-01, 2026-05-08, 2026-05-15, 2026-05-20, 2026-05-22, 2026-05-29, 2026-06-02, 2026-06-05, 2026-06-12, 2026-06-19, 2026-06-26, 2026-07-03, 2026-07-10, 2026-07-17, 2026-07-24, 2026-07-31, 2026-08-06, 2026-08-07, 2026-08-14, 2026-08-18, 2026-08-21, 2026-08-28, 2026-09-03, 2026-09-04, 2026-09-11, 2026-09-15, 2026-09-18, 2026-09-21, 2026-09-25, 2026-10-01, 2026-10-02, 2026-10-09, 2026-10-11
- **calendar** (29): 2026-01-05, 2026-01-19, 2026-02-02, 2026-02-16, 2026-02-21, 2026-03-02, 2026-03-16, 2026-03-30, 2026-04-13, 2026-04-27, 2026-05-11, 2026-05-25, 2026-05-28, 2026-06-08, 2026-06-09, 2026-06-22, 2026-07-06, 2026-07-20, 2026-08-03, 2026-08-17, 2026-08-31, 2026-09-12, 2026-09-14, 2026-09-19, 2026-09-26, 2026-09-28, 2026-10-03, 2026-10-10, 2026-10-12

## Source files

| File | Records counted from it | SHA-256 |
| :--- | ---: | :--- |
| `tasks/first-refusal/environment/workspace/messages/seed.json` | 92 | `a07017a4dd2d4c5e61d00626814b07777e9d582834ecdc2d7854f32168e08b6f` |
| `tasks/first-refusal/environment/workspace/files/seed.json` | 17 | `0044eb74823cb17bd4b1001e8aaf09355bee4f7cc313ff963a5087e82480f74b` |
| `tasks/first-refusal/environment/workspace/notes/seed.json` | 4 | `ec6cc8b43d26cd0dd31f149874f760c016cbf9bdad6178d30248e462f13c7975` |
| `tasks/first-refusal/environment/workspace/contacts/seed.json` | 10 | `afb39525acdd7488c3d7e7684890a2323ce4501bf30916480e66e63f16406ebf` |
| `tasks/first-refusal/environment/workspace/mail/seed.json` | 60 | `47add5123c83836242dc9e9b7a96a3e4034e0e7ed05408773c1afcdcf0d2b3dd` |
| `tasks/first-refusal/environment/workspace/calendar/seed.json` | 29 | `a4c27e40e25dabfbfe319336d415f6f6492b3b23ea24cc9d5544899e58f6c31f` |

## How the records reach the Apps

The adapter loads each `seed.json` with `env.load_seed` when the image is built and delivers each event with `env.apply_event` before the session it is due in. The local verifier check (`runs/local-verifier-check/report.txt`) runs the reference solution on these records: it finds the plan with `files.list`, reads it with `files.read`, and reads the emails with Hannah with `mail.search`. A count does not show that the history is realistic. The records themselves are in the files above for review.
