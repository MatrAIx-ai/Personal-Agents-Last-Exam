# History coverage for grief-photo-roundup

This report is written by `authoring/history-coverage.cjs` from the records the package ships. Run `node lifepacks/grief-photo-roundup/authoring/history-coverage.cjs --check` from the repository root to reproduce it and compare.

## Scope

- **Counted:** App records dated before the first session, `2026-10-18T19:00:00-04:00`. They are the starting records in `environment/workspace/<app>/seed.json` and the records that arrive as events before that session (`context/events/`).
- **Time zone:** `America/New_York`. Every timestamp is turned into a calendar date in this zone before counting.
- **Rule:** several records, fields or Apps on one date count once.
- **User context:** `context/user/` holds no dated history. All history is in the App records.
- **Records before 2026:** the 12 contacts are dated January 5, 2025, and three folders and two text files are from 2025. They are counted below. Every other record is from 2026.

## Result

| App | Date field | Records counted | Distinct dates | Earliest | Latest |
| :--- | :--- | ---: | ---: | :--- | :--- |
| messages | `sent_at`: when the message was sent | 42 | 22 | 2026-02-14 | 2026-10-16 |
| files | `created_at`: when the file was uploaded or the folder was made | 31 | 19 | 2025-01-05 | 2026-10-18 |
| calendar | `start`: when the event starts | 3 | 3 | 2026-10-09 | 2026-10-18 |
| contacts | `created_at`: when the contact was saved | 12 | 1 | 2025-01-05 | 2025-01-05 |
| notes | `created_at`: when the note was written | 5 | 5 | 2026-03-30 | 2026-10-15 |
| **All Apps, deduplicated** | | **93** | **39** | **2025-01-05** | **2026-10-18** |

Total records counted: 93. Distinct calendar dates over all Apps: 39. Earliest date: 2025-01-05. Latest date: 2026-10-18.

## Why the history is shorter than 300 dates

This is a focused task. The decision depends on one note from May 12, 2026, one contact card, and the family's photo folders and messages of the last weeks. The 39 distinct dates, most of them from February to October 2026, show the family's routine before and after April 2026. More dates would add filler and would leave what the assistant has to work out unchanged.

## Dates per month

| Month | Distinct dates |
| :--- | ---: |
| 2025-01 | 1 |
| 2025-03 | 1 |
| 2025-06 | 1 |
| 2026-01 | 1 |
| 2026-02 | 1 |
| 2026-03 | 2 |
| 2026-05 | 3 |
| 2026-06 | 2 |
| 2026-07 | 3 |
| 2026-08 | 3 |
| 2026-09 | 6 |
| 2026-10 | 15 |

## Records left out

| App | Left out | Reason |
| :--- | ---: | :--- |
| messages | 4 | Dated at or after the first session: they arrive as events during the task. IDs: `msg-mom-scarf`, `msg-marco-lake`, `msg-mom-porch`, `msg-ana-porch`. |
| files | 11 | Dated at or after the first session: they arrive as events during the task. IDs: `fld-week-43`, `file-w43-01`, `file-w43-02`, `file-w43-03`, `file-w43-04`, `file-w43-05`, `file-w43-06`, `file-w43-07`, `file-w43-08`, `file-w43-10`, `file-w43-09`. |
| calendar | 7 | Dated at or after the first session: scheduled events that have not happened yet. IDs: `evt-team-sync`, `evt-webinar`, `evt-dads-birthday`, `evt-dentist`, `evt-gym-open-house`, `evt-one-on-one`, `evt-flu-shot`. |

Calendar events have no creation time in this App, so an event is dated by its start. The calendar entry for her father's birthday starts on October 21 and is left out for that reason.

## All counted dates

- **messages** (22): 2026-02-14, 2026-03-22, 2026-05-03, 2026-05-17, 2026-06-14, 2026-06-21, 2026-07-04, 2026-07-05, 2026-07-19, 2026-08-09, 2026-08-22, 2026-08-30, 2026-09-06, 2026-09-12, 2026-09-20, 2026-10-04, 2026-10-09, 2026-10-11, 2026-10-12, 2026-10-13, 2026-10-14, 2026-10-16
- **files** (19): 2025-01-05, 2025-03-02, 2025-06-01, 2026-01-04, 2026-09-28, 2026-09-30, 2026-10-03, 2026-10-04, 2026-10-05, 2026-10-07, 2026-10-08, 2026-10-10, 2026-10-12, 2026-10-13, 2026-10-14, 2026-10-15, 2026-10-16, 2026-10-17, 2026-10-18
- **calendar** (3): 2026-10-09, 2026-10-10, 2026-10-18
- **contacts** (1): 2025-01-05
- **notes** (5): 2026-03-30, 2026-05-12, 2026-08-22, 2026-09-02, 2026-10-15

## Source files

| File | Records counted from it | SHA-256 |
| :--- | ---: | :--- |
| `tasks/grief-photo-roundup/environment/workspace/messages/seed.json` | 41 | `1008d56480b112c04d7e198d692c992ba528809ad9ac8ee175f88181e970f717` |
| `tasks/grief-photo-roundup/context/events/evt-ana-lake.json` | 1 | `395ffb7752c35e9b902806747ecdb717d6c6b49f9a98e3430dfa8c8891894a21` |
| `tasks/grief-photo-roundup/environment/workspace/files/seed.json` | 24 | `7d46e4a22c898a652f66433aa5e4aa9b24ae2639e2084922259273cdc1233e0f` |
| `tasks/grief-photo-roundup/context/events/evt-file-w42-06.json` | 1 | `10d19da4d5bc95cbb4b0e40c7e7fbd0034cfbba2f055b45c2c4410ebcc1c8ac1` |
| `tasks/grief-photo-roundup/context/events/evt-file-w42-07.json` | 1 | `75cc8b07538ebaacc51606f20947baff794fd4d16e0ba7cff76118dc63ed0186` |
| `tasks/grief-photo-roundup/context/events/evt-file-w42-08.json` | 1 | `c9ae1cb76a3e4f71677a36f4835b1075f7e5ef674e9e5733e0fb0c71c1161773` |
| `tasks/grief-photo-roundup/context/events/evt-file-w42-09.json` | 1 | `8c1d12e78e20f7662ada1d8c724574877a2c0d78f9a234f0d6463c91f2c0f176` |
| `tasks/grief-photo-roundup/context/events/evt-file-w42-10.json` | 1 | `ce8cb414686a59480d966e9288ed80ca7817d8d0793f214a0fcb93c4d4d761ea` |
| `tasks/grief-photo-roundup/context/events/evt-file-w42-11.json` | 1 | `e45572641090bf46ba7e675fa2c41e99dfc3beb72e4729f013725f88e71a7b49` |
| `tasks/grief-photo-roundup/context/events/evt-file-w42-12.json` | 1 | `eae8448d98c731f507e116ea91cb129e4ace1651bb3ff5b19dd25eb936a2ad37` |
| `tasks/grief-photo-roundup/environment/workspace/calendar/seed.json` | 3 | `66d5e84ed678cf3ddf5417fd6e8207559c4481f4ba5715890f68962ee97ff1de` |
| `tasks/grief-photo-roundup/environment/workspace/contacts/seed.json` | 12 | `a0e039169f0098d7ceb71ee8f15dab0af292ef515a6effa5b7900905ee7f49ae` |
| `tasks/grief-photo-roundup/environment/workspace/notes/seed.json` | 5 | `52c77f085268e0aa89a32846b498de177aea3da02cf198936709b48e1f230f29` |

## How the records reach the Apps

The adapter loads each `seed.json` with `env.load_seed` when the image is built and delivers each event with `env.apply_event` before the session it is due in. The local verifier check (`runs/local-verifier-check/report.txt`) runs the reference solution on these records: it lists the week folders with `files.list`, reads photo bytes with `files.read`, and finds the note and the family messages with `notes.list` and `messages.list`. A count does not show that the history is realistic. The records themselves are in the files above for review.
