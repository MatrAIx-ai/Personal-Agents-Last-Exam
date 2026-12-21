# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Asia/Kolkata`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-06-07T21:10:00+05:30`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **346 distinct dates** across the five sources, from 2025-01-01 to 2026-06-07 (523 days; 177 of them have no record).
- 787 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-01.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/no-help-in-games-with-her-father/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 56 | 56 | 50 | 2025-01-02 | 2026-06-05 | `b850d3ea9b9bf8489576f710e730b3075541c87f4fbcc65ba17d5638217f3a22` |
| Messages | `tasks/no-help-in-games-with-her-father/environment/workspace/messages/seed.json` | sent_at | 520 | 520 | 228 | 2025-01-01 | 2026-06-07 | `5b5d9aa376a0facc4535d7045e0c42156f98ee55c477640c70e7925fad285238` |
| Calendar | `tasks/no-help-in-games-with-her-father/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 90 | 85 | 83 | 2025-01-10 | 2026-06-04 | `ee8ce67c25425acdd9ecdf97fb4ff638fa278806182313f9bcacb4c8e518352a` |
| Notes | `tasks/no-help-in-games-with-her-father/environment/workspace/notes/seed.json` | created_at | 115 | 115 | 111 | 2025-01-01 | 2026-06-04 | `179428811c480a3aa6cb090100c7ada666d7179be3130e94e27c83206f9e8fc5` |
| Files | `tasks/no-help-in-games-with-her-father/environment/workspace/files/seed.json` | created_at (the day the file or folder was saved) | 11 | 11 | 8 | 2025-01-05 | 2026-02-22 | `c76ef913baadd08ffebc995611049eb3a6400032ea9e4b64c0e59db64d99a458` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 5 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across all five.

| Month | Mail | Messages | Calendar | Notes | Files | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 5 | 31 | 5 | 8 | 2 | 31 |
| 2025-02 | 4 | 16 | 4 | 6 | 1 | 22 |
| 2025-03 | 3 | 23 | 6 | 7 | 1 | 28 |
| 2025-04 | 4 | 3 | 5 | 7 | 1 | 15 |
| 2025-05 | 0 | 5 | 5 | 7 | 0 | 13 |
| 2025-06 | 3 | 21 | 6 | 7 | 0 | 27 |
| 2025-07 | 5 | 18 | 6 | 9 | 0 | 26 |
| 2025-08 | 2 | 6 | 4 | 6 | 0 | 14 |
| 2025-09 | 3 | 8 | 4 | 5 | 0 | 14 |
| 2025-10 | 4 | 21 | 4 | 5 | 0 | 25 |
| 2025-11 | 2 | 11 | 3 | 5 | 0 | 15 |
| 2025-12 | 1 | 5 | 2 | 2 | 0 | 10 |
| 2026-01 | 5 | 4 | 5 | 6 | 1 | 18 |
| 2026-02 | 3 | 20 | 2 | 4 | 2 | 23 |
| 2026-03 | 0 | 19 | 6 | 10 | 0 | 24 |
| 2026-04 | 3 | 6 | 7 | 8 | 0 | 18 |
| 2026-05 | 2 | 6 | 8 | 7 | 0 | 17 |
| 2026-06 | 1 | 5 | 1 | 2 | 0 | 6 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-02 `mail-bank-001`: statements@deccansahakari.example | Your quarterly statement is ready
- 2025-04-02 `mail-bank-002`: statements@deccansahakari.example | Your quarterly statement is ready
- 2025-08-29 `mail-league-005`: secretary@sahyadri-online-league.example | Sahyadri Online League 2025: final table
- 2026-01-03 `mail-society-004`: office@parijat-society.example | Maintenance from January
- 2026-06-05 `mail-league-014`: secretary@sahyadri-online-league.example | Sahyadri Online League 2026: table after round 14

**Messages**

- 2025-01-01 `conv-vasant-deshmukh-m001`: conv-vasant-deshmukh | New year, new game. I have White. Pawn to e4.
- 2025-03-12 `conv-vasant-deshmukh-m099`: conv-vasant-deshmukh | Re1
- 2025-07-15 `conv-vasant-deshmukh-m181`: conv-vasant-deshmukh | Rd3.
- 2025-12-13 `conv-ketaki-ranade-m029`: conv-ketaki-ranade | Perfect.
- 2026-06-07 `conv-vasant-deshmukh-m330`: conv-vasant-deshmukh | Bishop to c4. Forgive the late answer, the power was out all of yesterday evening. Knight to d4.

**Calendar**

- 2025-01-10 `evt-own-2025-01-10-dinner-with-ketaki`: Dinner with Ketaki
- 2025-05-06 `evt-site-2025-05-06`: Site visit: Nashik warehouse
- 2025-09-07 `evt-own-2025-09-07-ganpati-at-ketaki-s`: Ganpati at Ketaki's
- 2026-03-05 `evt-league-2026-r01`: League R1: Black against Sanika Bapat
- 2026-06-04 `evt-league-2026-r14`: League R14: Black against Tanvi Marathe

**Notes**

- 2025-01-01 `note-conversations-2025-q1`: Conversations with Anjali: Jan to Mar 2025
- 2025-04-10 `note-site-2025-04-10`: Site visit: Nashik warehouse, 10 Apr 2025
- 2025-08-23 `note-baba-medicines`: Baba's medicines after the eye operation
- 2026-02-10 `note-baba-game-13`: Baba, game 13
- 2026-06-04 `note-baba-game-14`: Baba, game 14

**Files**

- 2025-01-05 `file-rent-agreement`: file | Rent agreement, summary.txt
- 2025-01-05 `folder-home`: folder | Home
- 2025-02-02 `file-nagpur-trains`: file | Pune to Nagpur, trains I take.txt
- 2025-04-14 `file-society-water`: file | Society water timings.txt
- 2026-02-22 `file-league-fee-2026`: file | League fee 2026, receipt.txt

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
