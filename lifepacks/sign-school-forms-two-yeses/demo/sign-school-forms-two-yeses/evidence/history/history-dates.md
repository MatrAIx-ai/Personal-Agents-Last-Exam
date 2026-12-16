# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/New_York`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-04-20T19:40:00-04:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **299 distinct dates** across the 6 sources, from 2025-01-03 to 2026-04-20 (473 days; 174 of them have no record).
- 662 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-03.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/sign-school-forms-two-yeses/environment/workspace/mail/seed.json` | sent_at for mail he sent, received_at for mail he received | 140 | 140 | 116 | 2025-01-03 | 2026-04-17 | `93e408d4a0981eb57ee8a9c3afad92e2e547f69c97dda0de97d512c86d4456e2` |
| Messages | `tasks/sign-school-forms-two-yeses/environment/workspace/messages/seed.json` | sent_at | 369 | 369 | 155 | 2025-01-03 | 2026-04-20 | `480a6bb46ccebb4321616ef39f528d3ab3b98a904defc24413b72580d12a1eac` |
| Calendar | `tasks/sign-school-forms-two-yeses/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 111 | 101 | 101 | 2025-01-06 | 2026-04-20 | `7232494525ec8e7acf79712e643387f87bd608cb586b47dd3ccf3d54b8e76403` |
| Notes | `tasks/sign-school-forms-two-yeses/environment/workspace/notes/seed.json` | created_at | 10 | 10 | 10 | 2025-01-05 | 2025-12-13 | `43afa22b7ac7d1cac3de6231da2a8be8bc6306e8d4d4088aafbdf5062cd6ad66` |
| Files | `tasks/sign-school-forms-two-yeses/environment/workspace/files/seed.json` | the time a version of a file was saved | 9 | 9 | 9 | 2025-03-14 | 2026-03-04 | `642b7bfe9a7d67665b58605bb2987b1197e5796cfb50e55de9df35825352e5b8` |
| Portal | `tasks/sign-school-forms-two-yeses/environment/workspace/bellnote/seed.json` | published_at for a form, answered_at for an answer | 33 | 33 | 25 | 2025-01-13 | 2026-04-17 | `62e374fbf1b2a6571806adde1b0df78a9137d4a745c7eab38439765425ccd5cb` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 10 | They take place at or after the first session. They are scheduled entries, not history. |
| Files | 3 | Folders. They hold no content of their own. |
| Portal | 19 | The portal's own notices of posted forms. Each one is dated with its form, which is counted, and Mail holds the same notices. |
| Messages, portal, Mail | 5 | Priya's text of April 26 and the two forms of May 8 with their mail notices. They arrive between sessions and are not in the files loaded at the start. |

## By month

Distinct dates in each month, per source and across all 6.

| Month | Mail | Messages | Calendar | Notes | Files | Portal | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 6 | 11 | 5 | 3 | 0 | 1 | 18 |
| 2025-02 | 9 | 6 | 6 | 2 | 0 | 1 | 18 |
| 2025-03 | 7 | 10 | 7 | 1 | 1 | 2 | 18 |
| 2025-04 | 5 | 11 | 6 | 1 | 0 | 1 | 18 |
| 2025-05 | 5 | 10 | 6 | 0 | 0 | 2 | 18 |
| 2025-06 | 8 | 9 | 7 | 1 | 1 | 0 | 19 |
| 2025-07 | 6 | 9 | 5 | 0 | 0 | 0 | 18 |
| 2025-08 | 10 | 8 | 6 | 0 | 1 | 1 | 19 |
| 2025-09 | 9 | 11 | 8 | 0 | 1 | 3 | 20 |
| 2025-10 | 9 | 11 | 7 | 1 | 0 | 1 | 20 |
| 2025-11 | 4 | 10 | 10 | 0 | 0 | 2 | 19 |
| 2025-12 | 5 | 10 | 6 | 1 | 1 | 2 | 20 |
| 2026-01 | 5 | 10 | 6 | 0 | 1 | 1 | 18 |
| 2026-02 | 8 | 11 | 6 | 0 | 1 | 1 | 20 |
| 2026-03 | 11 | 8 | 5 | 0 | 2 | 2 | 19 |
| 2026-04 | 9 | 10 | 5 | 0 | 0 | 5 | 17 |

## Representative records

The first and last counted record of each source and up to three between them, with the stable record ID.

**Mail**

- 2025-01-03 `mail-bank-001`: statements@fairbrookcu.example | Your December 2024 statement is ready
- 2025-05-15 `mail-home-001`: office@willowcourtapts.example | Lease renewal: Unit 3B
- 2025-09-12 `mail-power-009`: billing@centerline-electric.example | Your Centerline Electric bill: $79.59
- 2026-01-05 `mail-work-013`: scheduling@capitalridge-ems.example | Your rota: February 2026
- 2026-04-17 `mail-ntf-0019`: bellnote@pale.example | Linden Park Elementary: Grade 5 day trip: Corran Glass Works, May 13

**Messages**

- 2025-01-03 `conv-abena-asante-m001`: conv-abena-asante | Happy new year, little brother.
- 2025-05-04 `conv-priya-raman-m036`: conv-priya-raman | Here.
- 2025-09-11 `conv-marcus-webb-m030`: conv-marcus-webb | Beer when we're off.
- 2026-01-11 `conv-priya-raman-m117`: conv-priya-raman | On my way.
- 2026-04-20 `conv-marcus-webb-m049`: conv-marcus-webb | Large. Long week ahead.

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

- 2025-03-14 `file-scan-2025-03-14#v1`: Scan 2025-03-14, version 1: Typed from a paper copy
- 2025-08-12 `file-school-calendar#v1`: Linden Park: 2025-26 school calendar, version 1: From the school's welcome mail of August 12, 2025
- 2025-12-04 `file-recert#v1`: Recertification checklist 2026, version 1: Daniel's own list
- 2026-02-18 `file-report-card-fall-2025#v1`: Leo: report card, fall 2025, version 1: Typed from the paper copy Leo brought home
- 2026-03-04 `file-recert#v2`: Recertification checklist 2026, version 2: Hours brought up to date after Renee's check of March 4, 2026

**Portal**

- 2025-01-13 `form-2501-nature-center`: posted: Grade 4 trip: Kessler Nature Center, January 30
- 2025-05-05 `form-2505-field-day`: posted: Field day, May 23
- 2025-10-20 `form-2510-walkathon`: posted: Fall walk-a-thon, October 31
- 2026-02-09 `form-2602-recorder`: posted: Recorder ensemble: after-school rehearsals
- 2026-04-17 `form-glass-works-trip`: posted: Grade 5 day trip: Corran Glass Works, May 13

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
