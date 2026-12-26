# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task and his earlier conversations with the assistant, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/New_York`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-04-20T19:40:00-04:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **307 distinct dates** across the 7 sources, from 2025-01-03 to 2026-04-20 (473 days; 166 of them have no record).
- The Apps alone: 299 distinct dates. The earlier conversations add 8.
- 771 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-03.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/sign-school-forms-two-yeses/environment/workspace/mail/seed.json` | sent_at for mail he sent, received_at for mail he received | 138 | 138 | 115 | 2025-01-03 | 2026-04-16 | `7d2d6617f988f1130ff0effa944c3329c7dfc2ed6cffddac2f0a3541e5dacdf9` |
| Messages | `tasks/sign-school-forms-two-yeses/environment/workspace/messages/seed.json` | sent_at | 376 | 376 | 157 | 2025-01-03 | 2026-04-20 | `60ae0ad7eda85899fc3562f602acd430243d6ca88926958d944e173399887131` |
| Calendar | `tasks/sign-school-forms-two-yeses/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 111 | 101 | 101 | 2025-01-06 | 2026-04-20 | `bb5e2f9c3c6a9de484a0ba94309e6988e00241098311e36370cc3dc5a6ccc55d` |
| Notes | `tasks/sign-school-forms-two-yeses/environment/workspace/notes/seed.json` | created_at | 10 | 10 | 10 | 2025-01-05 | 2025-12-13 | `43afa22b7ac7d1cac3de6231da2a8be8bc6306e8d4d4088aafbdf5062cd6ad66` |
| Files | `tasks/sign-school-forms-two-yeses/environment/workspace/files/seed.json` | the time a version of a file was saved | 38 | 38 | 38 | 2025-01-05 | 2026-04-08 | `5d1f4d50cb6b9e4fb4d8cc4ed4c0ade48566e945f5a7f8e52fad7c858d275f6b` |
| Portal | `tasks/sign-school-forms-two-yeses/environment/workspace/bellnote/seed.json` | published_at for a form, answered_at for an answer | 31 | 31 | 23 | 2025-01-13 | 2026-04-16 | `7b1cc2f52171dd78407cc8401d101cf105a10b6394835b5d60cdb274bc9cec03` |
| Earlier conversations | `tasks/sign-school-forms-two-yeses/context/user/history.json` | at, the day of the conversation | 77 | 77 | 77 | 2025-01-05 | 2026-04-19 | `e3148d03ab7141a7e305cb61edeffa6dab0100854daaf013ceaae603fec2900b` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 10 | They take place at or after the first session. They are scheduled entries, not history. |
| Files | 4 | Folders. They hold no content of their own. |
| Portal | 17 | The portal's own notices of posted forms. Each one is dated with its form, which is counted, and Mail holds the same notices. |
| Messages, portal, Mail | 6 | The texts of April 26 and May 8 from Priya's number and the two forms of May 8 with their mail notices. They arrive between sessions and are not in the files loaded at the start. |

## By month

Distinct dates in each month, per source and across all 7.

| Month | Mail | Messages | Calendar | Notes | Files | Portal | Earlier conversations | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 6 | 11 | 5 | 3 | 3 | 1 | 6 | 18 |
| 2025-02 | 9 | 6 | 6 | 2 | 3 | 1 | 3 | 18 |
| 2025-03 | 7 | 10 | 7 | 1 | 3 | 2 | 5 | 19 |
| 2025-04 | 5 | 11 | 6 | 1 | 1 | 1 | 3 | 18 |
| 2025-05 | 5 | 10 | 6 | 0 | 1 | 2 | 2 | 18 |
| 2025-06 | 8 | 9 | 7 | 1 | 4 | 0 | 4 | 19 |
| 2025-07 | 6 | 9 | 5 | 0 | 3 | 0 | 3 | 18 |
| 2025-08 | 10 | 8 | 6 | 0 | 3 | 1 | 5 | 19 |
| 2025-09 | 9 | 11 | 8 | 0 | 2 | 3 | 4 | 20 |
| 2025-10 | 9 | 11 | 7 | 1 | 2 | 1 | 4 | 20 |
| 2025-11 | 4 | 10 | 10 | 0 | 2 | 2 | 4 | 20 |
| 2025-12 | 5 | 10 | 6 | 1 | 2 | 2 | 4 | 22 |
| 2026-01 | 5 | 10 | 6 | 0 | 2 | 1 | 4 | 19 |
| 2026-02 | 8 | 11 | 6 | 0 | 3 | 1 | 5 | 20 |
| 2026-03 | 11 | 9 | 5 | 0 | 3 | 2 | 12 | 22 |
| 2026-04 | 8 | 11 | 5 | 0 | 1 | 3 | 9 | 17 |

## Representative records

The first and last counted record of each source and up to three between them, with the stable record ID.

**Mail**

- 2025-01-03 `mail-bank-001`: statements@fairbrookcu.example | Your December 2024 statement is ready
- 2025-05-15 `mail-home-001`: office@willowcourtapts.example | Lease renewal: Unit 3B
- 2025-09-08 `mail-ntf-0007`: bellnote@pale.example | Linden Park Elementary: Chromebook use agreement
- 2026-01-05 `mail-bank-013`: statements@fairbrookcu.example | Your December 2025 statement is ready
- 2026-04-16 `mail-ntf-0017`: bellnote@pale.example | Linden Park Elementary: Yearbook photo release

**Messages**

- 2025-01-03 `conv-abena-asante-m001`: conv-abena-asante | Happy new year, little brother.
- 2025-05-04 `conv-priya-raman-m037`: conv-priya-raman | He's saying goodbye to the cat. Two minutes.
- 2025-09-14 `conv-grace-asante-m018`: conv-grace-asante | Good. You work too much
- 2026-01-17 `conv-tom-brennan-m032`: conv-tom-brennan | Ice fishing? The lake's frozen.
- 2026-04-20 `conv-priya-raman-m152`: conv-priya-raman | Had a think about camp. It's a yes from me, his chest has been fine. Put his inhaler on the form. Don't sign the museum one though, he's been

**Calendar**

- 2025-01-06 `evt-20250106-days`: Days, Medic 14
- 2025-05-10 `evt-20250510-soccer`: Leo: soccer vs Riverbend FC
- 2025-09-08 `evt-20250908-nights`: Nights, Medic 14
- 2025-12-14 `evt-20251214-handover`: Handover: collect Leo at Priya's
- 2026-04-20 `evt-20260420-nights`: Nights, Medic 14

**Notes**

- 2025-01-05 `note-standing-instructions`: Standing instructions from Daniel
- 2025-01-18 `note-car`: Car
- 2025-02-22 `note-leo-sizes`: Leo: sizes
- 2025-04-10 `note-apartment`: Apartment: things to fix
- 2025-12-13 `note-leo-books`: Leo: books he liked

**Files**

- 2025-01-05 `file-scan-2025-01-05#v1`: Scan 2025-01-05, version 1: Text recognized from the scan
- 2025-04-09 `file-scan-2025-04-09#v1`: Scan 2025-04-09, version 1: Text recognized from the scan
- 2025-08-02 `file-scan-2025-08-02#v1`: Scan 2025-08-02, version 1: Text recognized from the scan
- 2025-12-04 `file-recert#v1`: Recertification checklist 2026, version 1: Daniel's own list
- 2026-04-08 `file-scan-2026-04-08#v1`: Scan 2026-04-08, version 1: Text recognized from the scan

**Portal**

- 2025-01-13 `form-2501-nature-center`: posted: Grade 4 trip: Kessler Nature Center, January 30
- 2025-04-07 `fr-0004`: signed: Grade 4 walking trip: Harrow Run Public Library, April 17
- 2025-09-23 `fr-0008`: signed: Grade 5 trip: Brightwater Pioneer Village, October 16
- 2026-01-12 `form-2601-ice-rink`: posted: Grade 5 trip: Westbrook ice rink, January 29
- 2026-04-16 `form-yearbook-photo-release`: posted: Yearbook photo release

**Earlier conversations**

- 2025-01-05 `conversation-2025-01-05`: 6 messages, opening "I'm setting you up to take some of the admin off me. I work rotating twelve-hour shifts, so I'm asleep in the day or on a truck at night ha
- 2025-06-03 `conversation-2025-06-03`: 4 messages, opening "Leo turns ten on Monday. Party on Saturday the 14th at two, at Maple Run Park, shelter 2. Twelve kids. What do I need?"
- 2025-10-26 `conversation-2025-10-26`: 3 messages, opening "Note for presents, before I forget. Leo: goalkeeper gloves and the space books. Mom: a photo book of the summer."
- 2026-03-04 `conversation-2026-03-04`: 3 messages, opening "Renee says I have 52 hours. Does that match yours?"
- 2026-04-19 `conversation-2026-04-19`: 5 messages, opening "Leo goes to Priya at five. What did he leave behind last time?"

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. The earlier conversations are loaded by the user chat. `query-demo.txt` in this folder shows the same records read back through the public tools of the Apps and the chat on the agent connection, with the counts the Apps return.
