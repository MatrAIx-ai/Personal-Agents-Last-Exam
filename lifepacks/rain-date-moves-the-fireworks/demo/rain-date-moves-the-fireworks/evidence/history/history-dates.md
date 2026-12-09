# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/New_York`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-07-03T07:10:00-04:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **409 distinct dates** across the four sources. 408 of them fall from 2025-01-02 to 2026-07-03 (548 days; 140 of them have no record).
- 1 record is dated before 2025: Notes `note-dad-and-the-fourth` of 2019-07-05 ("Dad and the Fourth"). The proposal plans this: the note is older than the history and carries its own dates of 2019 and 2023.
- 1067 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms (Mail, Messages, Calendar) are dated on or after 2025-01-01. Her own notes are text-only history and have no earliest date: the earliest Mail, Messages or Calendar record is dated 2025-01-02. The restriction holds.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/rain-date-moves-the-fireworks/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 237 | 237 | 201 | 2025-01-03 | 2026-07-03 | `1f7259c25db0758275c10956b02b12932bdbcd814d507b412c4d75563f6e81ae` |
| Messages | `tasks/rain-date-moves-the-fireworks/environment/workspace/messages/seed.json` | sent_at | 532 | 532 | 194 | 2025-01-02 | 2026-07-01 | `fd05386270e65f320646d7357b272bfd393c075907e105e40cbcf616a7393393` |
| Calendar | `tasks/rain-date-moves-the-fireworks/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 246 | 238 | 230 | 2025-01-02 | 2026-07-02 | `46c7bf657aba4a89f04819a174c350966daf70c9bedbeeaa1cf2a9179677ae8f` |
| Notes | `tasks/rain-date-moves-the-fireworks/environment/workspace/notes/seed.json` | created_at | 60 | 60 | 60 | 2019-07-05 | 2026-06-30 | `49cfcb0f425d8fba80d847d4fb98ee29df0b8c8cdc7a29cd1618453ae1422371` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 8 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 22 | Address-book cards. They carry the date the book was set up and are not dated activity. |
| Arrivals between the sessions | 2 | Messages delivered after the first session opens (context/events/). They are part of the task, not of the history before it. |

## By month

Distinct dates in each month, per source and across all four.

| Month | Mail | Messages | Calendar | Notes | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 2019-07 | 0 | 0 | 0 | 1 | 1 |
| 2025-01 | 11 | 8 | 13 | 6 | 21 |
| 2025-02 | 7 | 7 | 8 | 3 | 14 |
| 2025-03 | 13 | 9 | 14 | 3 | 21 |
| 2025-04 | 10 | 13 | 12 | 2 | 23 |
| 2025-05 | 9 | 11 | 15 | 5 | 24 |
| 2025-06 | 11 | 8 | 11 | 3 | 21 |
| 2025-07 | 5 | 13 | 13 | 3 | 21 |
| 2025-08 | 11 | 11 | 12 | 4 | 23 |
| 2025-09 | 10 | 7 | 15 | 6 | 24 |
| 2025-10 | 11 | 8 | 16 | 4 | 25 |
| 2025-11 | 9 | 16 | 13 | 3 | 25 |
| 2025-12 | 11 | 13 | 13 | 3 | 23 |
| 2026-01 | 13 | 9 | 12 | 2 | 24 |
| 2026-02 | 9 | 12 | 9 | 2 | 21 |
| 2026-03 | 10 | 13 | 13 | 3 | 24 |
| 2026-04 | 15 | 11 | 13 | 2 | 23 |
| 2026-05 | 10 | 13 | 13 | 2 | 23 |
| 2026-06 | 23 | 11 | 14 | 3 | 25 |
| 2026-07 | 3 | 1 | 1 | 0 | 3 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-03 `mail-cu-001`: memberservices@penmarrowcu.example | Your e-statement is ready
- 2025-05-24 `mail-nadine-003`: nadine.tremblay@tidewatermail.example | Book club: the next one
- 2025-11-04 `mail-school-009`: office@penmarrowschools.example | Penmarrow Middle School news: November
- 2026-04-02 `mail-cu-006`: memberservices@penmarrowcu.example | Your e-statement is ready
- 2026-07-03 `mail-weather-020`: bulletin@midcoastweatherdesk.example | Morning bulletin, Friday July 3

**Messages**

- 2025-01-02 `conv-bev-sawyer-m001`: conv-bev-sawyer | The oxygen order for the floor came in short. I flagged it for days.
- 2025-06-19 `conv-rachel-cyr-m012`: conv-rachel-cyr | Saving me a seat?
- 2025-11-08 `conv-ouellettes-michauds-m030`: conv-ouellettes-michauds | Found a box of old photographs in the attic. Raymond, you had hair.
- 2026-03-09 `conv-raymond-ouellette-m049`: conv-raymond-ouellette | It looks like seventy-five. I checked.
- 2026-07-01 `conv-raymond-ouellette-m061`: conv-raymond-ouellette | I'll bring the board. And the good pegs.

**Calendar**

- 2025-01-02 `evt-20250102-day-shift`: Day shift
- 2025-05-24 `evt-20250524-camp-open`: Open up camp
- 2025-10-02 `evt-20251002-furnace`: Furnace service: be home
- 2026-02-10 `evt-20260210-orthodontist`: Lucie: orthodontist
- 2026-07-02 `evt-20260702-day-shift`: Day shift

**Notes**

- 2019-07-05 `note-dad-and-the-fourth`: Dad and the Fourth
- 2025-04-26 `note-paint`: Paint
- 2025-08-24 `note-lucie-sizes`: Lucie: sizes
- 2025-12-16 `note-plowing`: Plowing
- 2026-06-30 `note-groceries`: Groceries

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
