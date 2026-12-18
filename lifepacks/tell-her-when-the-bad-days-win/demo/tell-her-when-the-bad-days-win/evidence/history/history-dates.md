# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Pacific/Auckland`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-04-14T20:30:00+12:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **331 distinct dates** across the sources, from 2025-01-07 to 2026-04-14 (463 days; 132 of them have no record).
- 858 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-07.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/tell-her-when-the-bad-days-win/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 153 | 153 | 129 | 2025-01-10 | 2026-04-08 | `ed10a4cb55845129fefc7b1cabce0fa80a2f0a73c3ab2986cb6e0683b8f8b264` |
| Messages | `tasks/tell-her-when-the-bad-days-win/environment/workspace/messages/seed.json` | sent_at | 488 | 488 | 185 | 2025-01-07 | 2026-04-14 | `80e3e8d5f4a80004a2ff23b102ac6e8f838c6079061a0927a2ca0cd8fa35dfc0` |
| Calendar | `tasks/tell-her-when-the-bad-days-win/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 147 | 139 | 138 | 2025-01-07 | 2026-04-13 | `4a2d9722cbcf8cd5c239247a4a52d11619d22f09aa1d7593d4c6d920f1c7f68e` |
| Notes | `tasks/tell-her-when-the-bad-days-win/environment/workspace/notes/seed.json` | created_at | 15 | 15 | 14 | 2025-01-12 | 2026-02-21 | `34790d395b7e9b06faa1b0d1503ad92a17dce973acba93856d8bde812fff8d4d` |
| Daily sheet | `tasks/tell-her-when-the-bad-days-win/environment/workspace/notes/seed.json` | the note's history: the time each day's line was added | 52 | 52 | 52 | 2026-02-21 | 2026-04-13 | `34790d395b7e9b06faa1b0d1503ad92a17dce973acba93856d8bde812fff8d4d` |
| Files | `tasks/tell-her-when-the-bad-days-win/environment/workspace/files/seed.json` | created_at | 11 | 11 | 10 | 2025-01-12 | 2026-02-20 | `d4bb49dc7f5fdd2900b2638cdd4c606e5afe6668920971203844b3707c40e066` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 8 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 18 | Address-book cards. They carry the date the book was set up and are not dated activity. |

## By month

Distinct dates in each month, per source and across all of them.

| Month | Mail | Messages | Calendar | Notes | Daily sheet | Files | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 2 | 9 | 6 | 1 | 0 | 1 | 13 |
| 2025-02 | 7 | 13 | 8 | 1 | 0 | 1 | 20 |
| 2025-03 | 5 | 10 | 9 | 1 | 0 | 1 | 24 |
| 2025-04 | 4 | 8 | 6 | 1 | 0 | 0 | 14 |
| 2025-05 | 12 | 11 | 10 | 0 | 0 | 0 | 21 |
| 2025-06 | 8 | 7 | 8 | 2 | 0 | 1 | 16 |
| 2025-07 | 9 | 9 | 7 | 1 | 0 | 1 | 19 |
| 2025-08 | 11 | 17 | 11 | 1 | 0 | 1 | 24 |
| 2025-09 | 11 | 11 | 8 | 1 | 0 | 0 | 23 |
| 2025-10 | 9 | 14 | 10 | 2 | 0 | 0 | 25 |
| 2025-11 | 10 | 14 | 12 | 1 | 0 | 0 | 22 |
| 2025-12 | 8 | 12 | 7 | 0 | 0 | 1 | 20 |
| 2026-01 | 11 | 11 | 9 | 0 | 0 | 1 | 19 |
| 2026-02 | 10 | 16 | 12 | 2 | 8 | 2 | 26 |
| 2026-03 | 10 | 13 | 10 | 0 | 31 | 0 | 31 |
| 2026-04 | 2 | 10 | 5 | 0 | 13 | 0 | 14 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-10 `mail-power-001`: care@geyserpower.example | Geyser Power: your bill for December
- 2025-06-07 `mail-power-006`: care@geyserpower.example | Geyser Power: your bill for May
- 2025-09-12 `mail-kuri-006`: orders@kuripetsupplies.example | Kuri Pet Supplies: order K-27841 is ready to collect
- 2026-01-07 `mail-power-013`: care@geyserpower.example | Geyser Power: your bill for December
- 2026-04-08 `mail-power-016`: care@geyserpower.example | Geyser Power: your bill for March

**Messages**

- 2025-01-07 `conv-colleen-draper-m001`: conv-colleen-draper | Late tonight. Key is under the blue pot.
- 2025-05-30 `conv-ngaire-thompson-m017`: conv-ngaire-thompson | Do you still have the pattern for the peggy squares?
- 2025-10-06 `conv-sione-faleafa-m034`: conv-sione-faleafa | Town. Parking. Wonderful.
- 2026-01-22 `conv-colleen-draper-m045`: conv-colleen-draper | Are you on a late tonight? Your car was still there at two.
- 2026-04-14 `conv-wiremu-parata-m102`: conv-wiremu-parata | Milk and ladder.

**Calendar**

- 2025-01-07 `evt-20250107-late-shift`: Late shift
- 2025-05-13 `evt-20250513-vet`: Tama: Dr Sopoaga, his back legs
- 2025-09-13 `evt-20250913-weekend-duty`: Weekend duty
- 2026-01-13 `evt-20260113-vet`: Tama: arthritis injection and bloods, Lakeside Vets
- 2026-04-13 `evt-20260413-late-shift`: Late shift

**Notes**

- 2025-01-12 `note-numbers`: Numbers I can never find
- 2025-04-02 `note-books`: Books
- 2025-08-18 `note-kete-marama`: Kete for Marama's 60th
- 2025-10-06 `note-speech-marama`: Speech for Marama
- 2026-02-21 `note-tama-daily-sheet`: Tama, daily sheet

**Daily sheet**

- 2026-02-21 `note-tama-daily-sheet#line-1`: Sat 21 Feb | Left a little breakfast, ate all his tea. Steps on his own. Clean. Slept through. Dozed in the sun by the back door. | marks: none | good
- 2026-03-05 `note-tama-daily-sheet#line-13`: Thu 5 Mar | Ate both meals. Slow on the steps but did them himself. Clean all day. Slept through. Stayed close to me all day. | marks: none | good
- 2026-03-18 `note-tama-daily-sheet#line-26`: Wed 18 Mar | (Hine, after late shift) Breakfast eaten, tea bowl empty. I had to lift his back end up the steps this morning. Clean. Slept. | Marks: steps | good
- 2026-03-31 `note-tama-daily-sheet#line-39`: Tue 31 Mar | Ate most of his breakfast and all his tea. Slow on the steps but did them himself. Clean all day. Slept well. Lay on the deck all afternoon. | mark
- 2026-04-13 `note-tama-daily-sheet#line-52`: Mon 13 Apr | (Hine, after late shift) Breakfast eaten, tea bowl empty when I got in. Had to help him up the steps before work. Clean. Slept. | Marks: steps | go

**Files**

- 2025-01-12 `folder-house-car`: folder | House and car
- 2025-03-02 `file-lakes-run-gates`: file | Lakes run, gates and dogs.txt
- 2025-07-08 `file-dog-registration`: file | Dog registration 2025-26, Tama.txt
- 2025-12-05 `file-wof-december-2025`: file | WOF and service, December 2025.txt
- 2026-02-20 `file-tama-good-days-and-bad-days`: file | Lakeside Vets, Tama: good days and bad days.txt

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
