# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/New_York`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-07-03T07:10:00-04:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **439 distinct dates** across the 5 sources. 439 of them fall from 2025-01-02 to 2026-07-03 (548 days; 109 of them have no record).
- Records dated before 2025: none.
- 1250 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms (Mail, Messages, Calendar) are dated on or after 2025-01-01. Her own notes and her conversations with the agent are text-only history and have no earliest date: the earliest Mail, Messages or Calendar record is dated 2025-01-02. The restriction holds.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/rain-date-moves-the-fireworks/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 237 | 237 | 201 | 2025-01-03 | 2026-07-03 | `0ea1dd23294810ce1febbf8327fa87fcff0bdb8b82ffd52d0c1b0f152bbfdbec` |
| Messages | `tasks/rain-date-moves-the-fireworks/environment/workspace/messages/seed.json` | sent_at | 582 | 582 | 200 | 2025-01-02 | 2026-07-01 | `df5b3162149ab49106af5270a9589c6716b67f512a8eeff9432ecd4dfe2ba11d` |
| Calendar | `tasks/rain-date-moves-the-fireworks/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 253 | 243 | 235 | 2025-01-02 | 2026-07-02 | `29f9fdc3870427022784d7b050812cef1aca73628fb9682fdcf433937ca41f4e` |
| Notes | `tasks/rain-date-moves-the-fireworks/environment/workspace/notes/seed.json` | created_at | 78 | 78 | 71 | 2025-01-04 | 2026-07-01 | `12b8d1d53a2264d454b498233c4b21803acdd6ffd22ee64f867ed27371495916` |
| Conversations | `tasks/rain-date-moves-the-fireworks/context/user/history.json` | at (when the conversation with the agent began) | 110 | 110 | 110 | 2025-01-05 | 2026-07-02 | `13122fec111a2655c537b750bb6b2e91ed333874b9dc5d09c5d45cc764b3cee4` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 10 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 22 | Address-book cards. They carry the date the book was set up and are not dated activity. |
| Arrivals between the sessions | 4 | Three messages and one mail delivered after the first session opens (context/events/). They are part of the task, not of the history before it. |

## By month

Distinct dates in each month, per source and across all of them.

| Month | Mail | Messages | Calendar | Notes | Conversations | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 11 | 9 | 13 | 7 | 6 | 23 |
| 2025-02 | 7 | 8 | 8 | 4 | 6 | 19 |
| 2025-03 | 13 | 12 | 15 | 3 | 6 | 25 |
| 2025-04 | 10 | 11 | 12 | 2 | 6 | 24 |
| 2025-05 | 9 | 11 | 15 | 6 | 6 | 25 |
| 2025-06 | 11 | 12 | 11 | 4 | 6 | 27 |
| 2025-07 | 5 | 14 | 14 | 4 | 6 | 24 |
| 2025-08 | 11 | 7 | 14 | 4 | 6 | 24 |
| 2025-09 | 10 | 13 | 15 | 7 | 6 | 26 |
| 2025-10 | 11 | 8 | 16 | 4 | 6 | 25 |
| 2025-11 | 9 | 12 | 13 | 4 | 6 | 24 |
| 2025-12 | 11 | 15 | 13 | 4 | 6 | 23 |
| 2026-01 | 13 | 11 | 12 | 2 | 6 | 26 |
| 2026-02 | 9 | 8 | 9 | 2 | 6 | 22 |
| 2026-03 | 10 | 10 | 13 | 3 | 6 | 24 |
| 2026-04 | 15 | 7 | 13 | 3 | 6 | 24 |
| 2026-05 | 10 | 15 | 13 | 3 | 6 | 24 |
| 2026-06 | 23 | 16 | 15 | 4 | 6 | 27 |
| 2026-07 | 3 | 1 | 1 | 1 | 2 | 3 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-03 `mail-cu-001`: memberservices@penmarrowcu.example | Your e-statement is ready
- 2025-05-24 `mail-nadine-003`: nadine.tremblay@tidewatermail.example | Book club: the next one
- 2025-11-04 `mail-school-009`: office@penmarrowschools.example | Penmarrow Middle School news: November
- 2026-04-02 `mail-cu-006`: memberservices@penmarrowcu.example | Your e-statement is ready
- 2026-07-03 `mail-weather-020`: bulletin@midcoastweatherdesk.example | Morning bulletin, Friday July 3

**Messages**

- 2025-01-02 `conv-rachel-cyr-m001`: conv-rachel-cyr | Thank you for watching my patients yesterday. That family meeting ran long.
- 2025-05-24 `conv-ouellettes-michauds-m016`: conv-ouellettes-michauds | I'll bring the folding chairs.
- 2025-10-20 `conv-dads-75th-m018`: conv-dads-75th | I will fix the headlight and say nothing.
- 2026-03-07 `conv-raymond-ouellette-m043`: conv-raymond-ouellette | Then I will eat it whatever it looks like.
- 2026-07-01 `conv-raymond-ouellette-m061`: conv-raymond-ouellette | I'll bring the board. And the good pegs.

**Calendar**

- 2025-01-02 `evt-20250102-day-shift`: Day shift
- 2025-05-24 `evt-20250524-camp-open`: Open up camp
- 2025-09-30 `evt-20250930-day-shift`: Day shift
- 2026-02-10 `evt-20260210-orthodontist`: Lucie: orthodontist
- 2026-07-02 `evt-20260702-day-shift`: Day shift

**Notes**

- 2025-01-04 `note-pay-periods`: Pay periods
- 2025-05-04 `note-conversations-2025-05`: Conversations with Corinne, May 2025
- 2025-09-04 `note-school`: School
- 2026-01-01 `note-2026`: 2026
- 2026-07-01 `note-conversations-2026-07`: Conversations with Corinne, July 2026

**Conversations**

- 2025-01-05 `conversation-2025-01-05`: notes/note-conversations-2025-01, entry 1 | New thing for this year. Keep a note of what we talk about, one note a month, and add each conversation when we fini
- 2025-05-15 `conversation-2025-05-15`: notes/note-conversations-2025-05, entry 4 | Spring concert. Lucie had a solo, eight bars, and she did not squeak once.
- 2025-06-22 `conversation-2025-06-22`: notes/note-conversations-2025-06, entry 4 | Can we go through the summer tonight? I want it all in one place before it starts, because once it starts I won't ha
- 2025-10-02 `conversation-2025-10-02`: notes/note-conversations-2025-10, entry 1 | Furnace done. New nozzle and filter. Same man as Dad's, so he went there after.
- 2026-02-22 `conversation-2026-02-22`: notes/note-conversations-2026-02, entry 4 | Lucie turns thirteen on the 14th of March. Bowling at Harbor Lanes, two to four, six girls. Chocolate cake with rasp
- 2026-07-02 `conversation-2026-07-02`: notes/note-conversations-2026-07, entry 2 | Lucie's passport photo. Where can we get it done this week?

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
