# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Europe/Oslo`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-02-03T07:05:00+01:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **369 distinct dates** across the four sources, from 2025-01-02 to 2026-02-02 (397 days; 28 of them have no record).
- 1406 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-02.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/grey-day-run-her-plan/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 275 | 275 | 205 | 2025-01-02 | 2026-02-02 | `be149d3cfe06592dca07b0b03f21485c02ca6568cb7da11cc49d01c1ee83c0f5` |
| Messages | `tasks/grey-day-run-her-plan/environment/workspace/messages/seed.json` | sent_at | 621 | 621 | 213 | 2025-01-04 | 2026-01-31 | `a8b71fa46a749d17e2a54e929c3fce954f99fe0f1b2b41239c3346a6454d6bc8` |
| Calendar | `tasks/grey-day-run-her-plan/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 457 | 425 | 269 | 2025-01-02 | 2026-02-02 | `1e2e7730fc67a4f3923b3487a21f6c6dc193e8be6e3d8e68d63ab73f80250562` |
| Notes | `tasks/grey-day-run-her-plan/environment/workspace/notes/seed.json` | created_at | 85 | 85 | 80 | 2025-01-03 | 2026-01-12 | `1a89c0420cf95f41f352d879d38d264ca55f98ee07c82bb0a566380031e3623c` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 32 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 23 | Address-book cards. They carry the date the book was set up and are not dated activity. |

## By month

Distinct dates in each month, per source and across all four.

| Month | Mail | Messages | Calendar | Notes | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 13 | 15 | 22 | 11 | 28 |
| 2025-02 | 16 | 20 | 20 | 7 | 27 |
| 2025-03 | 16 | 13 | 21 | 8 | 28 |
| 2025-04 | 17 | 19 | 21 | 6 | 28 |
| 2025-05 | 12 | 15 | 25 | 6 | 31 |
| 2025-06 | 14 | 20 | 22 | 8 | 29 |
| 2025-07 | 14 | 11 | 9 | 2 | 22 |
| 2025-08 | 15 | 14 | 24 | 3 | 30 |
| 2025-09 | 18 | 13 | 24 | 10 | 30 |
| 2025-10 | 18 | 21 | 23 | 6 | 30 |
| 2025-11 | 16 | 17 | 21 | 5 | 29 |
| 2025-12 | 16 | 14 | 15 | 5 | 25 |
| 2026-01 | 19 | 21 | 20 | 3 | 30 |
| 2026-02 | 1 | 0 | 2 | 0 | 2 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-02 `mail-coop-001`: styret@skansen-borettslag.example | Skansen Borettslag: notices for January
- 2025-04-07 `mail-bike-001`: verksted@sykkelverkstedet.example | Spring service: drop-off Saturday 12 April at 10:00
- 2025-07-16 `mail-audio-007`: kvittering@lydhylla.example | Lydhylla: receipt for July
- 2025-11-02 `mail-bank-011`: varsel@vestlandsbanken.example | Your statement for October is ready
- 2026-02-02 `mail-coop-014`: styret@skansen-borettslag.example | Skansen Borettslag: notices for February

**Messages**

- 2025-01-04 `conv-turid-dahl-m001`: conv-turid-dahl | I bought the good butter.
- 2025-04-22 `conv-liv-solheim-m025`: conv-liv-solheim | Still on for 16:00?
- 2025-07-24 `conv-turid-dahl-m039`: conv-turid-dahl | I cannot find the number for the chimney sweep.
- 2025-11-07 `conv-ragnhild-nilsen-m033`: conv-ragnhild-nilsen | For Monday's review: do you want the fee estimate printed?
- 2026-01-31 `conv-turid-dahl-m083`: conv-turid-dahl | Bringing two.

**Calendar**

- 2025-01-02 `evt-20250102-standup`: Stand-up
- 2025-04-08 `evt-20250408-client-meeting`: Client meeting: Møhlenpris schoolyard, with the client (Bergen kommune) (cancelled)
- 2025-07-06 `evt-20250706-sunday-dinner`: Sunday dinner at Mamma's
- 2025-10-21 `evt-20251021-standup`: Stand-up
- 2026-02-02 `evt-20260202-drawing-review`: Drawing review: Nygårdsparken playground

**Notes**

- 2025-01-03 `note-todo-2025-01`: To do: January 2025
- 2025-03-04 `note-todo-2025-03`: To do: March 2025
- 2025-06-01 `note-todo-2025-06`: To do: June 2025
- 2025-09-28 `note-roof-park`: The roof park in Oslo
- 2026-01-12 `note-grey-day-plan-v3`: Grey-day plan (with Dr Lunde), version 3

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
