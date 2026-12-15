# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Asia/Samarkand`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-01-08T19:20:00+05:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **306 distinct dates** across the four sources, from 2025-01-02 to 2026-01-07 (371 days; 65 of them have no record).
- 853 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-02.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/stay-longer-inside-the-180-days/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 238 | 238 | 155 | 2025-01-02 | 2026-01-06 | `58265e89d718d35e86d0c77f9c1ee4c3e09f162b02be995755619e3ddb261d2d` |
| Messages | `tasks/stay-longer-inside-the-180-days/environment/workspace/messages/seed.json` | sent_at | 462 | 462 | 164 | 2025-01-02 | 2026-01-07 | `0b2c49cf8398945e7b6bd0db64cb40f85780284da49e959a63dbeddd7f57707c` |
| Calendar | `tasks/stay-longer-inside-the-180-days/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 131 | 128 | 123 | 2025-01-05 | 2026-01-06 | `09f59031046f67f400bc522153a7b2fc364da00bcbaa76d734e22ae7c4f3f2c4` |
| Notes | `tasks/stay-longer-inside-the-180-days/environment/workspace/notes/seed.json` | created_at | 25 | 25 | 24 | 2025-01-10 | 2025-12-26 | `846bbc20c16a984ec0d52fdc64a6a1ff8c317b21fc517b21d36ed94ff25713bd` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 3 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 91 | Address-book cards. They carry the date the book was set up and are not dated activity. |
| Files | 38 | 6 folders and 32 documents, dated on the day each was filed, from 2024 to 2025. They are papers she keeps, not dated activity. |

## By month

Distinct dates in each month, per source and across all four.

| Month | Mail | Messages | Calendar | Notes | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 13 | 9 | 5 | 4 | 21 |
| 2025-02 | 11 | 7 | 8 | 2 | 19 |
| 2025-03 | 10 | 9 | 10 | 2 | 22 |
| 2025-04 | 13 | 9 | 7 | 1 | 24 |
| 2025-05 | 10 | 9 | 10 | 1 | 23 |
| 2025-06 | 11 | 11 | 14 | 1 | 23 |
| 2025-07 | 15 | 13 | 13 | 2 | 26 |
| 2025-08 | 17 | 12 | 12 | 0 | 24 |
| 2025-09 | 12 | 17 | 5 | 5 | 25 |
| 2025-10 | 13 | 18 | 12 | 2 | 31 |
| 2025-11 | 12 | 22 | 13 | 1 | 30 |
| 2025-12 | 12 | 22 | 11 | 3 | 31 |
| 2026-01 | 6 | 6 | 3 | 0 | 7 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-02 `m-001`: tenants@ridgeproperty.example | Rent received: January 2025
- 2025-04-03 `m-060`: support@ridgelinefiber.example | Payment received: April 2025
- 2025-07-24 `m-119`: holds@ridgelibrary.example | Your hold is ready
- 2025-10-03 `m-178`: members@midwestfederal.example | Was this you?
- 2026-01-06 `m-238`: members@midwestfederal.example | Your January 2026 statement is ready

**Messages**

- 2025-01-02 `conv-dilbar-usmanova-m001`: conv-dilbar-usmanova | Happy New Year again! Timur says thank you for the money, he is buying a goalkeeper's gloves.
- 2025-06-06 `conv-mavluda-rashidova-m023`: conv-mavluda-rashidova | Better than mine. Eid mubarak, Mama.
- 2025-09-15 `conv-gulnora-saidova-m003`: conv-gulnora-saidova | First morning done. Blood pressure 145 over 90. She ate porridge. She does not like me yet.
- 2025-11-14 `conv-gulnora-saidova-m038`: conv-gulnora-saidova | Thank you.
- 2026-01-07 `conv-dilbar-usmanova-m145`: conv-dilbar-usmanova | I know.

**Calendar**

- 2025-01-05 `evt-20250105-call-mama`: Call Mama
- 2025-04-27 `evt-20250427-call-mama`: Call Mama
- 2025-07-14 `evt-20250713-ask-dilbar`: Ask Dilbar about Mama's blood pressure
- 2025-10-21 `evt-20251021-physio`: Physio with Kamola
- 2026-01-06 `evt-20260106-physio`: Physio with Kamola

**Notes**

- 2025-01-10 `note-conversations-2025`: Conversations with Nilufar, 2025
- 2025-03-11 `note-navruz`: Navruz: samsa for forty
- 2025-07-16 `note-saturday-rota`: Saturday rota
- 2025-09-30 `note-samarkand-wifi`: Mama's flat: things to know
- 2025-12-26 `note-new-year`: New Year at Mama's

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
