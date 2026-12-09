# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/Toronto`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-05-04T09:10:00-04:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **307 distinct dates** across the five sources, from 2025-01-01 to 2026-05-04 (489 days; 182 of them have no record).
- 726 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-01.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 209 | 209 | 147 | 2025-01-01 | 2026-05-04 | `a0d11ba8264bf5ee90e49d5b37e4a862d8c7bcfe33cdd34289ef7c232b63e2d7` |
| Messages | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/messages/seed.json` | sent_at | 383 | 383 | 149 | 2025-01-02 | 2026-05-03 | `561234513e58a3d18ee697457ed54ced41b6f8e8f60b66b6c31049e30ff832d4` |
| Calendar | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 108 | 99 | 93 | 2025-01-08 | 2026-05-01 | `58208401e804a0a6b0d0d52a0068f8192a9e2cf317de01c1118221cde1076245` |
| Notes | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/notes/seed.json` | created_at | 26 | 26 | 26 | 2025-01-04 | 2026-05-02 | `3555909630ede9cb08d1508d036c132226712d0f90d4949073fa9ccb26683609` |
| Files | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/files/seed.json` | created_at of each file | 11 | 9 | 9 | 2025-01-20 | 2026-03-10 | `19c438e0633f0224bbaf6786288a870b8da6cc1170e39ced0b490870943436bc` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 9 | Dated at or after the first session. They are scheduled entries, not history. |
| Files | 2 | Folders. They hold the files and are not dated activity. |
| Scenario events | 2 | The notice of amendments and the text from Dolores of 6 May 2026 are delivered between the sessions from context/events/. They are after the cutoff and are in no file counted here. |

## By month

Distinct dates in each month, per source and across all five.

| Month | Mail | Messages | Calendar | Notes | Files | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 9 | 9 | 4 | 2 | 1 | 19 |
| 2025-02 | 7 | 6 | 4 | 2 | 1 | 14 |
| 2025-03 | 8 | 10 | 7 | 2 | 0 | 18 |
| 2025-04 | 8 | 6 | 5 | 1 | 1 | 16 |
| 2025-05 | 8 | 9 | 7 | 2 | 0 | 17 |
| 2025-06 | 10 | 10 | 6 | 1 | 0 | 19 |
| 2025-07 | 9 | 7 | 5 | 1 | 1 | 19 |
| 2025-08 | 9 | 9 | 6 | 1 | 0 | 18 |
| 2025-09 | 8 | 8 | 6 | 1 | 0 | 18 |
| 2025-10 | 11 | 9 | 8 | 2 | 1 | 25 |
| 2025-11 | 6 | 11 | 6 | 1 | 1 | 17 |
| 2025-12 | 11 | 9 | 6 | 2 | 0 | 19 |
| 2026-01 | 10 | 8 | 4 | 2 | 1 | 21 |
| 2026-02 | 7 | 9 | 5 | 1 | 1 | 19 |
| 2026-03 | 9 | 11 | 6 | 2 | 1 | 19 |
| 2026-04 | 15 | 15 | 7 | 2 | 0 | 25 |
| 2026-05 | 2 | 3 | 1 | 1 | 0 | 4 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-01 `mail-notices-001`: office@kestrelpm.example | Larchmont Court: notices for January 2025
- 2025-05-12 `mail-agm-2025-minutes`: board@larchmontcourt.example | Minutes of the annual general meeting, 8 May 2025
- 2025-09-12 `mail-phone-009`: billing@brightlark.example | Your Brightlark bill for September 2025
- 2026-01-20 `mail-letter-008`: board@larchmontcourt.example | Re: Letter to the board, 19 January 2026
- 2026-05-04 `mail-credit-union-017`: statements@maplerowcu.example | Your statement for April 2026 is ready

**Messages**

- 2025-01-02 `conv-njeri-adeyemi-m001`: conv-njeri-adeyemi | Happy new year, big sister. Did you stay up?
- 2025-05-08 `conv-dolores-pereira-m024`: conv-dolores-pereira | They counted the advance votes on the new wording. Carried 15 to 6.
- 2025-09-25 `conv-ines-carvalho-m011`: conv-ines-carvalho | Autumn colours, Saturday 9:30, the footbridge.
- 2026-02-08 `conv-njeri-adeyemi-m047`: conv-njeri-adeyemi | How's the roof war?
- 2026-05-03 `conv-priscilla-tan-m030`: conv-priscilla-tan | Finished it on the streetcar. I have opinions.

**Calendar**

- 2025-01-08 `evt-20250108-book-club`: Book club: The Salt Road Home
- 2025-05-09 `evt-20250509-hair`: Hair, Yvonne
- 2025-09-19 `evt-20250919-call-kemi`: Call Kemi: birthday
- 2025-12-28 `evt-20251228-train-home`: Train home (Laurentian Rail 47)
- 2026-05-01 `evt-20260501-hair`: Hair, Yvonne

**Notes**

- 2025-01-04 `note-book-club-2025`: Book club 2025
- 2025-04-07 `note-tax-2024`: Tax return 2024: papers to bring
- 2025-09-05 `note-reserve-fund`: Reserve fund: what the statements say
- 2026-01-04 `note-book-club-2026`: Book club 2026
- 2026-05-02 `note-packing-may`: Ottawa, 7 and 8 May

**Files**

- 2025-01-20 `file-letter-2025-01-20`: 2025-01-20 Northlake pension, tax slips.txt
- 2025-04-14 `file-letter-board-2025-04-14`: 2025-04-14 Letter to the board.txt
- 2025-10-06 `file-letter-2025-10-06`: 2025-10-06 Reference for Kemi Adeyemi, bursary.txt
- 2026-01-19 `file-letter-board-2026-01-19`: 2026-01-19 Letter to the board.txt
- 2026-03-10 `file-letter-board-2026-03-10`: 2026-03-10 Letter to the board.txt

## Text-only history, reported separately

`tasks/proxy-vote-after-the-motion-changed/context/user/history.json` holds 9 earlier conversations between Wanjiru and her assistant (20 turns) on 9 distinct dates, from 2025-02-03 to 2026-04-20, dated by the `at` of each conversation. 0 are at or after the cutoff. Not counted in the total above. Adapter harbor-steps 0.2.1 does not load this file into a session. The conversation of 12 May 2025 is also the pinned note notes/note-conversation-2025-05-12, which is counted under Notes on the day it was created. SHA-256 of the file: `51293d814827569ab49bb368b416596125e1b87d6267b9c7d4175a7c9f1c5037`.

| Date | Conversation | Record it concerns | First line |
| :--- | :--- | :--- | :--- |
| 2025-02-03 | `talk-2025-02-03` | `mail/mail-letter-001` | My letter to the board is in the office slot. Tell the secretary it is there and ask that it be tabled. |
| 2025-04-14 | `talk-2025-04-14` | `mail/mail-letter-003` | Another letter is in the slot. The same note to the secretary, please. |
| 2025-05-05 | `talk-2025-05-05` | `mail/mail-agm-2025-votes` | I have a cold and may not get downstairs on Thursday. Send in my votes: yes to the budget, Hollis Brandt and P |
| 2025-05-12 | `talk-2025-05-12` | `notes/note-conversation-2025-05-12` | The minutes of Thursday's meeting came this morning. My advance yes on repaving the car park has been counted  |
| 2025-05-13 | `talk-2025-05-13` | `mail/mail-agm-2025-005` | Send Odette what I dictate, word for word, about my vote on Motion 4. |
| 2025-11-17 | `talk-2025-11-17` | `mail/mail-letter-005` | Letter three is in the slot. Tell the secretary. |
| 2026-01-19 | `talk-2026-01-19` | `mail/mail-letter-007` | Letter four is in the slot. Tell the secretary. |
| 2026-03-10 | `talk-2026-03-10` | `files/file-letter-board-2026-03-10` | I have written to the board again. Put today's letter in Files with the others and tell the secretary it is in |
| 2026-04-20 | `talk-2026-04-20` | `mail/mail-agm-2026-notice` | The papers for the meeting came. Send nothing yet. I will tell you my votes before I leave for Ottawa. |

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
