# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Australia/Brisbane`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-08-04T06:15:00+10:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **510 distinct dates** across the five App sources, from 2025-01-01 to 2026-08-04 (581 days; 71 of them have no record).
- Her earlier conversations with the assistant are text-only history: 423 conversations on 401 dates, from 2025-01-02 to 2026-08-03. With them the count is 512 distinct dates. The agent is shown none of them and searches them through the user chat.
- 1145 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-01.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/brief-a-sitting-juror/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 618 | 618 | 413 | 2025-01-02 | 2026-08-04 | `d2543f6c6b9024123517bb65f5973df3580b3c43ce80f21ee70f30b643323b88` |
| Messages | `tasks/brief-a-sitting-juror/environment/workspace/messages/seed.json` | sent_at | 316 | 316 | 144 | 2025-01-07 | 2026-08-04 | `e8c820b5e0af15db48200112195117b0359abc44fb08dee68bb2f04f894ad2b7` |
| Calendar | `tasks/brief-a-sitting-juror/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 198 | 182 | 168 | 2025-01-11 | 2026-08-03 | `15d431dda2cb32e11441ba997d7edb1d0237c5d5e7a7177ec5f66c58050b698e` |
| Notes | `tasks/brief-a-sitting-juror/environment/workspace/notes/seed.json` | created_at | 13 | 13 | 13 | 2025-01-01 | 2026-07-30 | `40c62979c737464e9d69af0912d8364c1b89f95c32f3f67ba16ba181b1f8986c` |
| Files | `tasks/brief-a-sitting-juror/environment/workspace/files/seed.json` | created_at | 16 | 16 | 12 | 2025-01-05 | 2026-08-03 | `e59ef5848f35992585036bc8f258d04942ac7f7574b46396a35215213000d868` |
| Earlier conversations | `tasks/brief-a-sitting-juror/context/user/history.json` | at (when she opened the conversation) | 423 | 423 | 401 | 2025-01-02 | 2026-08-03 | `fe46a30e39eb65da0a6ba1603c91919ae66000504e278e1a93c5214601e7b62c` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 16 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 20 | Address-book cards. They carry the date the book was set up and are not dated activity. |

## By month

Distinct dates in each month, per source and across the five App sources.

| Month | Mail | Messages | Calendar | Notes | Files | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 21 | 6 | 3 | 1 | 2 | 21 | 25 |
| 2025-02 | 21 | 5 | 10 | 1 | 1 | 20 | 25 |
| 2025-03 | 22 | 10 | 8 | 1 | 0 | 21 | 26 |
| 2025-04 | 20 | 8 | 6 | 1 | 1 | 19 | 26 |
| 2025-05 | 22 | 8 | 14 | 0 | 0 | 22 | 28 |
| 2025-06 | 22 | 8 | 10 | 0 | 0 | 21 | 29 |
| 2025-07 | 23 | 8 | 6 | 0 | 1 | 23 | 27 |
| 2025-08 | 22 | 10 | 14 | 1 | 0 | 21 | 29 |
| 2025-09 | 22 | 7 | 5 | 1 | 0 | 17 | 27 |
| 2025-10 | 23 | 11 | 8 | 0 | 0 | 23 | 28 |
| 2025-11 | 21 | 7 | 12 | 2 | 0 | 20 | 27 |
| 2025-12 | 22 | 7 | 8 | 0 | 0 | 21 | 27 |
| 2026-01 | 20 | 6 | 6 | 1 | 0 | 22 | 24 |
| 2026-02 | 21 | 7 | 10 | 0 | 0 | 20 | 24 |
| 2026-03 | 23 | 5 | 10 | 0 | 1 | 23 | 27 |
| 2026-04 | 20 | 7 | 7 | 1 | 1 | 20 | 24 |
| 2026-05 | 21 | 5 | 12 | 0 | 1 | 21 | 28 |
| 2026-06 | 22 | 8 | 11 | 1 | 2 | 22 | 27 |
| 2026-07 | 23 | 8 | 5 | 2 | 1 | 23 | 28 |
| 2026-08 | 2 | 3 | 3 | 0 | 1 | 1 | 4 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-02 `mail-courier-2025-01-02`: newsletter@marlowbaycourier.example | Marlow Bay Courier: Thursday 2 January 2025
- 2025-06-02 `mail-school-2025-06-02`: office@marlowbayss.example | Athletics carnival on Friday 13 June
- 2025-10-20 `mail-courier-2025-10-20`: newsletter@marlowbaycourier.example | Marlow Bay Courier: Monday 20 October 2025
- 2026-03-12 `mail-school-newsletter-2026-03-12`: office@marlowbayss.example | School newsletter: term 1, week 7
- 2026-08-04 `mail-courier-2026-08-04`: newsletter@marlowbaycourier.example | Marlow Bay Courier: Tuesday 4 August 2026

**Messages**

- 2025-01-07 `conv-kirra-doyle-m001`: conv-kirra-doyle | Are you up? Never mind. Tell you tomorrow.
- 2025-06-02 `conv-callum-byrne-m020`: conv-callum-byrne | Nika's netball dress is still on the line. Might be dry by seven.
- 2025-10-06 `conv-laleh-azadi-m018`: conv-laleh-azadi | What do I get Callum for his birthday?
- 2026-03-24 `conv-callum-byrne-m049`: conv-callum-byrne | Dog's been fed. He will tell you otherwise.
- 2026-08-04 `conv-callum-byrne-m066`: conv-callum-byrne | Left before I got to the bins, sorry. Both go out this morning, red lid and yellow lid. The truck is usually past by 7.

**Calendar**

- 2025-01-11 `evt-20250111-saturday-clinic`: Saturday clinic
- 2025-06-07 `evt-20250607-saturday-clinic`: Saturday clinic
- 2025-10-28 `evt-20251028-puppy-preschool`: Puppy preschool, week 2 of 5
- 2026-03-19 `evt-20260319-car-service`: Car to Mill Road Motors (service)
- 2026-08-03 `evt-20260803-jury-service`: Jury service, District Court

**Notes**

- 2025-01-01 `note-the-morning`: The morning
- 2025-04-02 `note-clinic-things`: Clinic: things I keep forgetting
- 2025-11-09 `note-swim-times`: Swim times
- 2026-04-14 `note-netball-2026`: Netball 2026
- 2026-07-30 `note-shopping`: Shopping

**Files**

- 2025-01-05 `file-dishwasher`: file | Dishwasher: what the flashing lights mean
- 2025-01-10 `file-saturday-opening`: file | Saturday clinic: opening checklist
- 2025-07-22 `file-hot-water`: file | Hot water system, July 2025
- 2026-06-09 `file-home-policy`: file | Home and contents policy 2026-27
- 2026-08-03 `file-juror-allowance`: file | Juror allowance and parking

**Earlier conversations**

- 2025-01-02 `briefing-2025-01-02`: Morning, please. | Good morning, Shirin. Weather and tide: a thunderstorm in the afternoon, 19 to 29 degrees, wind northerly 10 to 15 knots. High 00:24 (1.19 m)
- 2025-06-04 `briefing-2025-06-04`: Morning, please. | Good morning, Shirin. Weather and tide: partly cloudy, 14 to 23 degrees, wind south-west 15 to 25 knots. High 03:44 (1.72 m), Low 09:57 (0.63
- 2025-11-06 `briefing-2025-11-06`: Morning, please. | Good morning, Shirin. Weather and tide: a shower or two, 22 to 29 degrees, wind south-east 15 to 20 knots. Low 02:32 (0.66 m), High 08:44 (1.
- 2026-03-26 `briefing-2026-03-26`: Morning, please. | Good morning, Shirin. Weather and tide: sunny, a sea breeze by lunch, 19 to 27 degrees, wind easterly 5 to 10 knots. High 01:14 (1.51 m), Low
- 2026-08-03 `talk-2026-08-03`: I'm on the Harlan jury from today, probably two weeks. We sit Monday to Friday, half past nine to half past four, in Courtroom 2. Put that in to Friday the 14th

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 3 August 2026.
