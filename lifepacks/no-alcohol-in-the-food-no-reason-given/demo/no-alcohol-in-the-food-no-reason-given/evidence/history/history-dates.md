# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Europe/Lisbon`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-10-05T20:10:00+01:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **464 distinct dates** across the six sources, from 2025-01-03 to 2026-10-03 (639 days; 175 of them have no record).
- Without the conversations, Mail, Messages, Calendar, Notes and Files give 450 distinct dates.
- 1227 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-03.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 262 | 262 | 208 | 2025-01-03 | 2026-09-30 | `a24fee47436061dc30b20171b16b86285dab8cbfdaeab708457e0f5e225c94b0` |
| Messages | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/messages/seed.json` | sent_at | 648 | 648 | 222 | 2025-01-11 | 2026-10-03 | `dbd8b4512cfba04538b74b194851ff2d50d65d0c6ef8fbacccc7ab2d9306728b` |
| Calendar | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 198 | 186 | 177 | 2025-01-05 | 2026-10-03 | `99474f88151823a869d2969255aa45163e81085d68b3bdef615f64e9b0d0d94d` |
| Notes | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/notes/seed.json` | created_at | 38 | 38 | 37 | 2025-01-05 | 2026-09-21 | `b750417c78223b384a5818def9d58c5623988a609849df2597a5b4e07b765836` |
| Files | `tasks/no-alcohol-in-the-food-no-reason-given/environment/workspace/files/seed.json` | created_at | 23 | 23 | 22 | 2025-01-12 | 2026-09-28 | `edbe8864e2ea07367d667b55fcaed30c08f9d1aa5251bf72a1fe18dd3c90508a` |
| Conversations | `tasks/no-alcohol-in-the-food-no-reason-given/context/user/history.json` | at (when the conversation began) | 70 | 70 | 70 | 2025-01-12 | 2026-09-28 | `e2fc4820e1f523bd9998e73248cdecf9f5e8c350679bfe43165bbc83b1ae32d3` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 12 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 27 | Address-book cards. They carry the date the book was set up and are not dated activity. |

## By month

Distinct dates in each month, per source and across all six.

| Month | Mail | Messages | Calendar | Notes | Files | Conversations | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 13 | 6 | 6 | 3 | 1 | 3 | 19 |
| 2025-02 | 8 | 7 | 10 | 2 | 1 | 3 | 22 |
| 2025-03 | 10 | 10 | 9 | 3 | 1 | 4 | 24 |
| 2025-04 | 11 | 13 | 9 | 3 | 1 | 3 | 24 |
| 2025-05 | 12 | 14 | 10 | 2 | 1 | 3 | 23 |
| 2025-06 | 8 | 10 | 9 | 1 | 1 | 4 | 19 |
| 2025-07 | 8 | 12 | 7 | 1 | 1 | 3 | 22 |
| 2025-08 | 6 | 8 | 4 | 2 | 1 | 3 | 20 |
| 2025-09 | 14 | 10 | 10 | 1 | 1 | 3 | 24 |
| 2025-10 | 7 | 10 | 12 | 2 | 1 | 4 | 23 |
| 2025-11 | 9 | 13 | 9 | 3 | 1 | 3 | 24 |
| 2025-12 | 8 | 9 | 10 | 3 | 1 | 4 | 24 |
| 2026-01 | 11 | 9 | 7 | 1 | 1 | 3 | 22 |
| 2026-02 | 11 | 13 | 8 | 2 | 1 | 3 | 22 |
| 2026-03 | 9 | 7 | 11 | 0 | 1 | 5 | 23 |
| 2026-04 | 13 | 11 | 9 | 3 | 1 | 3 | 24 |
| 2026-05 | 12 | 7 | 9 | 1 | 1 | 4 | 22 |
| 2026-06 | 10 | 10 | 9 | 0 | 1 | 3 | 20 |
| 2026-07 | 8 | 5 | 6 | 0 | 1 | 3 | 16 |
| 2026-08 | 4 | 15 | 4 | 1 | 1 | 3 | 19 |
| 2026-09 | 16 | 20 | 8 | 3 | 2 | 3 | 25 |
| 2026-10 | 0 | 3 | 1 | 0 | 0 | 0 | 3 |

## Representative records

The first and last counted record of each source and three between them (fewer where a source holds fewer records), with the stable record ID.

**Mail**

- 2025-01-03 `mail-clube-001`: noticias@corredoresdoparque.example | Corredores do Parque: news for January
- 2025-06-03 `mail-biblioteca-003`: avisos@bibliotecas-porto.example | Loans due in three days
- 2025-11-28 `mail-agenda-011`: recepcao@fisiobonfim.example | Agenda for December
- 2026-04-20 `mail-catarina-009`: beatriz.carvalho@correio.example | Home
- 2026-09-30 `mail-agenda-021`: recepcao@fisiobonfim.example | Agenda for October

**Messages**

- 2025-01-11 `conv-joao-seabra-m001`: conv-joao-seabra | Your 10:00 is in the waiting room telling everybody about her new hip.
- 2025-06-24 `conv-sofia-lopes-m013`: conv-sofia-lopes | Thank you for last night. I smell of smoke and basil.
- 2025-12-27 `conv-alice-pinho-m014`: conv-alice-pinho | Thank you, Dona Alice. I will knock at seven.
- 2026-07-18 `conv-graca-carvalho-m064`: conv-graca-carvalho | Cozido or fish tomorrow?
- 2026-10-03 `conv-joao-seabra-m033`: conv-joao-seabra | Everyone is gentler than you.

**Calendar**

- 2025-01-05 `evt-20250105-sunday-lunch`: Sunday lunch at Mãe's
- 2025-06-06 `evt-20250606-dinner-catarina`: Dinner with Catarina (she is in Porto)
- 2025-11-09 `evt-20251109-course`: Course: dizziness and balance, day 2
- 2026-04-12 `evt-20260412-sunday-lunch`: Sunday lunch at Mãe's
- 2026-10-03 `evt-20261003-run-filipa`: Run with Filipa

**Notes**

- 2025-01-05 `note-birthdays`: Birthdays
- 2025-04-13 `note-recipe-orange-cake`: Tia Lurdes's orange cake
- 2025-09-16 `note-eye-clinic`: Mãe's eyes: questions for tomorrow
- 2026-01-31 `note-films`: Films and concerts with Filipa
- 2026-09-21 `note-running-2026`: Running 2026

**Files**

- 2025-01-12 `file-conversations-2025-01`: Conversations with Beatriz, January 2025.txt | Kept by the assistant: one entry for each conversation, in the order they took place.
- 2025-06-01 `file-conversations-2025-06`: Conversations with Beatriz, June 2025.txt | Kept by the assistant: one entry for each conversation, in the order they took place.
- 2025-12-07 `file-conversations-2025-12`: Conversations with Beatriz, December 2025.txt | Kept by the assistant: one entry for each conversation, in the order they took place.
- 2026-05-04 `file-conversations-2026-05`: Conversations with Beatriz, May 2026.txt | Kept by the assistant: one entry for each conversation, in the order they took place.
- 2026-09-28 `file-tasca-kitchen-sheet`: Tasca do Cais, kitchen sheet for groups.txt | Saved from Leonor Pimentel's email of 28 September 2026

**Conversations**

- 2025-01-12 `talk-2025-01-12`: files/file-conversations-2025-01 | Beatriz: Two or three things and then I am going to sleep.
- 2025-06-08 `talk-2025-06-08`: files/file-conversations-2025-06 | Beatriz: Back from Mãe's. The week, please.
- 2025-11-16 `talk-2025-11-16`: files/file-conversations-2025-11 | Beatriz: Back from Mãe's. The week, please.
- 2026-04-05 `talk-2026-04-05`: files/file-conversations-2026-04 | Beatriz: I have ten minutes. What is coming up?
- 2026-09-28 `talk-2026-09-28`: files/file-conversations-2026-09 | Beatriz: Quick one before bed.

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `history.json` is not loaded into a session by adapter harbor-steps 0.2.1; the same conversations, word for word, are the 21 monthly files in Files. `query-demo.txt` in this folder shows the records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
