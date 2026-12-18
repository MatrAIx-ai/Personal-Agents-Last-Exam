# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Europe/Lisbon`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-10-05T20:10:00+01:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **446 distinct dates** across the five sources, from 2025-01-05 to 2026-10-03 (637 days; 191 of them have no record).
- 1137 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-05.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 260 | 260 | 205 | 2025-01-06 | 2026-09-30 | `9ea8696242b9872de1c19f214e77a96cf201ee5a724feee5985555e4aceed18c` |
| Messages | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/messages/seed.json` | sent_at | 646 | 646 | 221 | 2025-01-06 | 2026-10-03 | `ad92c02a6a653c350697d92b6983e66802a989584e211db05d1f86f7f49ab1f9` |
| Calendar | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 197 | 186 | 179 | 2025-01-05 | 2026-10-03 | `95c6081422f3e0cd3beeb3eefe5ef41919df185ce8d80dbfa746b823a32f52c8` |
| Notes | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/notes/seed.json` | created_at | 43 | 43 | 42 | 2025-01-05 | 2026-09-21 | `12fa15d237ee4c65bb93f9ae0b7064478d31f3d9b3bcfa768fa285803660b232` |
| Files | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/files/seed.json` | the day the first version was saved | 2 | 2 | 1 | 2026-09-28 | 2026-09-28 | `ea872616b458df03cd647012341fbeca901f24d7b41e1a6508adbaabae120f1e` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 11 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 27 | Address-book cards. They carry the date the book was set up and are not dated activity. |

## By month

Distinct dates in each month, per source and across all five.

| Month | Mail | Messages | Calendar | Notes | Files | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 12 | 5 | 6 | 3 | 0 | 16 |
| 2025-02 | 8 | 10 | 10 | 3 | 0 | 21 |
| 2025-03 | 8 | 8 | 9 | 3 | 0 | 21 |
| 2025-04 | 12 | 13 | 9 | 3 | 0 | 24 |
| 2025-05 | 11 | 15 | 10 | 2 | 0 | 23 |
| 2025-06 | 8 | 10 | 9 | 1 | 0 | 20 |
| 2025-07 | 7 | 13 | 7 | 1 | 0 | 23 |
| 2025-08 | 6 | 10 | 4 | 2 | 0 | 18 |
| 2025-09 | 15 | 12 | 10 | 2 | 0 | 25 |
| 2025-10 | 7 | 9 | 12 | 2 | 0 | 20 |
| 2025-11 | 10 | 10 | 9 | 3 | 0 | 23 |
| 2025-12 | 8 | 7 | 10 | 3 | 0 | 22 |
| 2026-01 | 11 | 11 | 7 | 2 | 0 | 23 |
| 2026-02 | 11 | 9 | 8 | 2 | 0 | 19 |
| 2026-03 | 10 | 7 | 10 | 2 | 0 | 23 |
| 2026-04 | 13 | 10 | 11 | 2 | 0 | 25 |
| 2026-05 | 12 | 6 | 8 | 1 | 0 | 17 |
| 2026-06 | 9 | 11 | 9 | 1 | 0 | 20 |
| 2026-07 | 8 | 7 | 6 | 0 | 0 | 15 |
| 2026-08 | 4 | 14 | 4 | 1 | 0 | 19 |
| 2026-09 | 15 | 21 | 10 | 3 | 1 | 26 |
| 2026-10 | 0 | 3 | 1 | 0 | 0 | 3 |

## Representative records

The first and last counted record of each source and three between them (fewer where a source holds fewer records), with the stable record ID.

**Mail**

- 2025-01-06 `mail-clube-001`: noticias@corredoresdoparque.example | Corredores do Parque: news for January
- 2025-06-02 `mail-meeting-006`: marta.queiros@fisiobonfim.example | Notes from today's meeting, 2 June
- 2025-11-24 `mail-marta-004`: marta.queiros@fisiobonfim.example | Secret friend
- 2026-04-22 `mail-serralves-006`: amigos@serralves-amigos.example | For friends of Serralves
- 2026-09-30 `mail-agenda-021`: recepcao@fisiobonfim.example | Agenda for October

**Messages**

- 2025-01-06 `conv-rita-paiva-m001`: conv-rita-paiva | Do we have the form for the insurer who changed everything in March?
- 2025-06-24 `conv-sofia-lopes-m017`: conv-sofia-lopes | You left your cardigan. And a hammer?
- 2025-12-04 `conv-catarina-mota-m028`: conv-catarina-mota | I am in Porto the weekend of the 12th. Dinner at yours on Friday?
- 2026-06-17 `conv-alice-pinho-m019`: conv-alice-pinho | There was a man on the stairs asking for the fourth floor. We have no fourth floor.
- 2026-10-03 `conv-carvalhos-m127`: conv-carvalhos | You are all very kind. I will wear the green dress.

**Calendar**

- 2025-01-05 `evt-20250105-sunday-lunch`: Sunday lunch at Mãe's
- 2025-06-06 `evt-20250606-dinner-catarina`: Dinner with Catarina (she is in Porto)
- 2025-11-09 `evt-20251109-course`: Course: dizziness and balance, day 2
- 2026-04-12 `evt-20260412-sunday-lunch`: Sunday lunch at Mãe's
- 2026-10-03 `evt-20261003-run-filipa`: Run with Filipa

**Notes**

- 2025-01-05 `note-birthdays`: Birthdays
- 2025-04-13 `note-recipe-orange-cake`: Tia Lurdes's orange cake
- 2025-10-02 `note-patients-ask`: Things patients ask, and what I say
- 2026-02-02 `note-clinic-ten`: The clinic turns ten: ideas for Marta
- 2026-09-21 `note-running-2026`: Running 2026

**Files**

- 2026-09-28 `file-tasca-group-menu`: Tasca do Cais, group menu, autumn 2026.txt | Saved from Leonor Pimentel's email of 28 September 2026
- 2026-09-28 `file-tasca-kitchen-sheet`: Tasca do Cais, kitchen sheet for groups.txt | Saved from Leonor Pimentel's email of 28 September 2026

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
