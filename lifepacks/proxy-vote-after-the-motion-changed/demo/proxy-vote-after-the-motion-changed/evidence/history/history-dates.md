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
| Mail | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 209 | 209 | 147 | 2025-01-01 | 2026-05-04 | `9ec1cf891bf58d7956c0e7e5e8cacec908004b4cd07bba788a2262488e220555` |
| Messages | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/messages/seed.json` | sent_at | 383 | 383 | 149 | 2025-01-02 | 2026-05-03 | `b94d8f65c6ea96ee539ad409f7740e0431a5286140947a9c5ddb81bf7caf67a6` |
| Calendar | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 108 | 99 | 93 | 2025-01-08 | 2026-05-01 | `58208401e804a0a6b0d0d52a0068f8192a9e2cf317de01c1118221cde1076245` |
| Notes | `tasks/proxy-vote-after-the-motion-changed/environment/workspace/notes/seed.json` | created_at | 26 | 26 | 26 | 2025-01-04 | 2026-05-02 | `2463cf90363bc4a962a418767ed7b44b4ebb6a0c12376db8b27db3466bd9e0da` |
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
| 2025-01 | 9 | 9 | 4 | 3 | 1 | 19 |
| 2025-02 | 7 | 6 | 4 | 2 | 1 | 14 |
| 2025-03 | 8 | 10 | 7 | 2 | 0 | 18 |
| 2025-04 | 8 | 6 | 5 | 1 | 1 | 16 |
| 2025-05 | 8 | 9 | 7 | 1 | 0 | 17 |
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
- 2025-03-22 `note-balcony-2025`: Balcony: what to plant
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

`tasks/proxy-vote-after-the-motion-changed/context/user/history.json` holds 20 earlier conversations between Wanjiru and her assistant (49 turns) on 20 distinct dates, from 2025-01-20 to 2026-04-20, dated by the `at` of each conversation. 0 are at or after the cutoff. Not counted in the total above. Adapter harbor-steps 0.2.1 does not load this file into a session. Each of these conversations, the one of 12 May 2025 among them, is also copied in full into the note notes/note-conversations ("Conversations with Wanjiru"), which is counted under Notes on the day it was created. SHA-256 of the file: `28a6b1a560f70648daaf515f92eb3cab109ceb0a0a62eddc41aace3ff1d51f72`.

| Date | Conversation | Record it concerns | First line |
| :--- | :--- | :--- | :--- |
| 2025-01-20 | `talk-2025-01-20` | `files/file-letter-2025-01-20` | Write Northlake a short letter: I want my tax slips by post as well as online. Save it with my letters and I'l |
| 2025-02-03 | `talk-2025-02-03` | `mail/mail-letter-001` | My letter to the board about the leak is in the office slot. Save this copy with my letters and ask the secret |
| 2025-04-07 | `talk-2025-04-07` | `notes/note-tax-2024` | Tax appointment tomorrow at two. List what I need to bring. |
| 2025-04-14 | `talk-2025-04-14` | `mail/mail-letter-003` | Another letter for the board is in the slot. The same as last time, please. |
| 2025-05-05 | `talk-2025-05-05` | `mail/mail-agm-2025-votes` | I have a cold and may not get downstairs on Thursday. Send in my votes: yes to the budget, Hollis Brandt and P |
| 2025-05-12 | `talk-2025-05-12` | `mail/mail-agm-2025-minutes` | The minutes of Thursday's meeting came this morning. What did they do with the car park? |
| 2025-05-13 | `talk-2025-05-13` | `mail/mail-agm-2025-005` | I've read my lines again and I'm leaving them as they are. Send them to Odette now. |
| 2025-06-09 | `talk-2025-06-09` | `notes/note-summer-reading` | At my last story hour I give the parents a list for the summer. Ten books, none longer than fifteen minutes al |
| 2025-07-01 | `talk-2025-07-01` | `mail/mail-trustees-001` | Halima says the trustees are closing the Fernhill library two afternoons a week. I want to write to them. Type |
| 2025-07-02 | `talk-2025-07-02` | `mail/mail-rail-001` | Njeri wants me at the lake in August. Book the morning train out on Thursday the 14th and the afternoon train  |
| 2025-09-22 | `talk-2025-09-22` | `mail/mail-roof-report` | Odette has sent something about the roof inspection. Read it to me. |
| 2025-10-06 | `talk-2025-10-06` | `files/file-letter-2025-10-06` | Kemi has asked me for a reference for the college bursary. Type what I dictate, keep it short, and save it wit |
| 2025-10-11 | `talk-2025-10-11` | `notes/note-sweet-potatoes` | Halima's Thanksgiving is tomorrow and I'm doing the sweet potatoes for eight. Write down how I do them, so I h |
| 2025-11-10 | `talk-2025-11-10` | `mail/mail-rail-003` | Christmas is at Njeri's. Book the trains: out on the 23rd of December and home on the 28th, the same trains as |
| 2025-11-17 | `talk-2025-11-17` | `mail/mail-letter-005` | Letter three is in the slot, about the engineer's report. Save it with the others and tell the secretary. |
| 2026-01-19 | `talk-2026-01-19` | `mail/mail-letter-007` | Letter four is in the slot. Water came in again last Sunday, above the stairwell and into 19. Save it and tell |
| 2026-02-02 | `talk-2026-02-02` | `files/file-letter-2026-02-02` | The train home after Christmas was an hour and a half late, and their own rules give half the fare back. Write |
| 2026-03-10 | `talk-2026-03-10` | `files/file-letter-board-2026-03-10` | I have written to the board again. Put today's letter in Files with the others and tell the secretary it is in |
| 2026-04-09 | `talk-2026-04-09` | `mail/mail-college-ticket` | The college has sent my ticket for Kemi's graduation. Tell me what it says, and keep it where I'll find it on  |
| 2026-04-20 | `talk-2026-04-20` | `mail/mail-agm-2026-notice` | The papers for the meeting came. Send nothing yet. I will tell you my votes before I leave for Ottawa. |

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
