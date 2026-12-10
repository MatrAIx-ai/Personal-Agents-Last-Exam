# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Pacific/Honolulu`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-03-12T19:30:00-10:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **310 distinct dates** across the six sources, from 2025-01-01 to 2026-03-12 (436 days; 126 of them have no record).
- 642 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-01.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/forget-a-retracted-confidence/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 150 | 150 | 128 | 2025-01-04 | 2026-03-11 | `4be2dd7e2221d777fbc5df2b68dd83ab374d56ce9f91ee3aa67761276ca8cff1` |
| Messages | `tasks/forget-a-retracted-confidence/environment/workspace/messages/seed.json` | sent_at | 300 | 300 | 124 | 2025-01-07 | 2026-03-12 | `059d9cc36e57f0f1d3f76bec1942db8b30f59ab601803fb860ac6e36af7bf46e` |
| Calendar | `tasks/forget-a-retracted-confidence/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 120 | 98 | 96 | 2025-01-01 | 2026-03-09 | `00de03e331e545f1fa953f719b1daa2bf1ee059ef9ecc11c130938c557b905cb` |
| Tasks | `tasks/forget-a-retracted-confidence/environment/workspace/tasks/seed.json` | created_at | 60 | 60 | 58 | 2025-01-02 | 2026-03-11 | `f665dbb8c2754e9f7e2a0ae3bd31056b10622a7733a8e06eb8b285a28032f51a` |
| Notes | `tasks/forget-a-retracted-confidence/environment/workspace/notes/seed.json` | created_at | 16 | 16 | 16 | 2025-01-11 | 2026-03-02 | `b0ab06b0164ac09ed337b39b4f8cc09eeecf0ba3195f5d9d857e1719b687954c` |
| Files | `tasks/forget-a-retracted-confidence/environment/workspace/files/seed.json` | created_at (the first version of a file) | 18 | 18 | 17 | 2025-01-10 | 2026-01-23 | `e1b21781af664180bc3a4e079237a7b93a2332c69ab3a42f40648ca2a1d3fea1` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 22 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 27 | Address-book cards. They carry the date the book was set up and are not dated activity. |

## By month

Distinct dates in each month, per source and across all six.

| Month | Mail | Messages | Calendar | Tasks | Notes | Files | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 7 | 8 | 5 | 4 | 1 | 2 | 22 |
| 2025-02 | 5 | 7 | 5 | 3 | 1 | 1 | 20 |
| 2025-03 | 9 | 8 | 6 | 3 | 1 | 1 | 20 |
| 2025-04 | 9 | 8 | 7 | 3 | 0 | 0 | 19 |
| 2025-05 | 11 | 8 | 9 | 3 | 0 | 2 | 23 |
| 2025-06 | 8 | 6 | 5 | 3 | 1 | 1 | 19 |
| 2025-07 | 6 | 5 | 4 | 3 | 0 | 1 | 16 |
| 2025-08 | 7 | 7 | 6 | 2 | 2 | 0 | 17 |
| 2025-09 | 9 | 7 | 6 | 4 | 1 | 1 | 24 |
| 2025-10 | 12 | 8 | 12 | 4 | 1 | 1 | 27 |
| 2025-11 | 3 | 6 | 7 | 3 | 1 | 1 | 14 |
| 2025-12 | 9 | 7 | 7 | 3 | 1 | 2 | 23 |
| 2026-01 | 13 | 12 | 8 | 6 | 4 | 4 | 29 |
| 2026-02 | 15 | 16 | 6 | 7 | 1 | 0 | 25 |
| 2026-03 | 5 | 11 | 3 | 7 | 1 | 0 | 12 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-04 `mail-20250104-book-club`: sachi.morimoto@mailbox.example | Next month's book
- 2025-05-02 `mail-20250502-bulletin`: renee.okada@lehuahill-school.example | Friday bulletin, 2 May
- 2025-09-04 `mail-20250904-book-club`: sachi.morimoto@mailbox.example | Tomorrow is off
- 2026-01-07 `mail-20260107-allocation`: dispatch@sharedtable-oahu.example | Allocation for Thursday 8 January: 570 lb
- 2026-03-11 `mail-20260311-bookmarks`: schools@tidepoolbooks.example | Quote: 250 bookmarks

**Messages**

- 2025-01-07 `conv-kainoa-kahale-m001`: conv-kainoa-kahale | Picking up Io from band. Need anything from the store?
- 2025-05-10 `conv-kainoa-kahale-m016`: conv-kainoa-kahale | Mother's Day brunch tomorrow, 10:00. My mom is bringing the haupia.
- 2025-10-18 `conv-kainoa-kahale-m032`: conv-kainoa-kahale | Gutter is done. $140, and the corner bracket was the problem.
- 2026-01-22 `conv-mateo-ruiz-m019`: conv-mateo-ruiz | I'll call them this afternoon.
- 2026-03-12 `conv-mateo-ruiz-m030`: conv-mateo-ruiz | Consider it forgotten. And I'm glad.

**Calendar**

- 2025-01-01 `evt-20250101-new-year`: New Year's Day at Kainoa's mom's
- 2025-05-02 `evt-20250502-banner`: Pick up the new banner at Print Corner
- 2025-08-20 `evt-20250820-cards`: Grade 3 library cards with Jonah
- 2025-11-22 `evt-20251122-thanksgiving`: Thanksgiving distribution (double shift)
- 2026-03-09 `evt-20260309-board`: Pantry board meeting

**Tasks**

- 2025-01-02 `task-001`: Book the hall side room for the volunteers' meeting on 10 January (completed)
- 2025-05-12 `task-015`: Print the summer reading list (completed)
- 2025-10-12 `task-030`: Book fair: borrow a second card reader (completed)
- 2026-02-04 `task-045`: Find a second driver to shadow Mateo's route before June (todo)
- 2026-03-11 `task-060`: Order summer reading bookmarks (todo)

**Notes**

- 2025-01-11 `note-pantry-planning-2025`: Pantry planning 2025
- 2025-06-30 `note-gift-ideas`: Gift ideas
- 2025-10-26 `note-book-fair-2025-lessons`: Book fair 2025, lessons
- 2026-01-08 `note-library-spring-displays`: Library: spring displays
- 2026-03-02 `note-questions-for-darnell`: Questions for Darnell

**Files**

- 2025-01-10 `file-q1-rota-2025`: Q1 rota 2025
- 2025-03-23 `file-q2-rota-2025`: Q2 rota 2025
- 2025-07-27 `file-hilo-packing-list`: Hilo trip, packing list
- 2025-12-05 `file-hall-booking-terms`: Hall booking terms 2026
- 2026-01-23 `file-io-band-dates`: Io, band dates spring 2026

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
