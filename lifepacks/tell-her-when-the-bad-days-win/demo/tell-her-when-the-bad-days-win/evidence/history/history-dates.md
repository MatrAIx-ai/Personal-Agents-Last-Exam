# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Pacific/Auckland`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-04-14T20:30:00+12:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **335 distinct dates** across the sources, from 2025-01-07 to 2026-04-14 (463 days; 128 of them have no record).
- 922 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-07.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/tell-her-when-the-bad-days-win/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 153 | 153 | 124 | 2025-01-09 | 2026-04-08 | `0c3ee4a2921ee416ca3236e56b791019d69201c458d2e261c32a24cff219435c` |
| Messages | `tasks/tell-her-when-the-bad-days-win/environment/workspace/messages/seed.json` | sent_at | 511 | 511 | 186 | 2025-01-07 | 2026-04-14 | `2684aac78009b57d4de545b12bfc0440be3f959eb41294f57b4f043a453d5fab` |
| Calendar | `tasks/tell-her-when-the-bad-days-win/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 149 | 141 | 140 | 2025-01-07 | 2026-04-12 | `8c116a18b5346e2f27892619fda9835a0dc864d930da6352ad286597e1cd84b4` |
| Notes | `tasks/tell-her-when-the-bad-days-win/environment/workspace/notes/seed.json` | created_at | 24 | 24 | 24 | 2025-01-12 | 2026-02-21 | `d96161a81e2a691e7086b614391d1a3ec8633a1398c47efe4960180134196aeb` |
| Daily sheet | `tasks/tell-her-when-the-bad-days-win/environment/workspace/notes/seed.json` | the note's history: the time each day's line was added | 52 | 52 | 52 | 2026-02-21 | 2026-04-13 | `d96161a81e2a691e7086b614391d1a3ec8633a1398c47efe4960180134196aeb` |
| Conversations | `tasks/tell-her-when-the-bad-days-win/environment/workspace/notes/seed.json` | the note's history: the time each conversation's entry was added | 30 | 30 | 30 | 2026-01-02 | 2026-04-13 | `d96161a81e2a691e7086b614391d1a3ec8633a1398c47efe4960180134196aeb` |
| Files | `tasks/tell-her-when-the-bad-days-win/environment/workspace/files/seed.json` | created_at | 11 | 11 | 10 | 2025-01-12 | 2026-02-20 | `d4bb49dc7f5fdd2900b2638cdd4c606e5afe6668920971203844b3707c40e066` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 8 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 18 | Address-book cards. They carry the date the book was set up and are not dated activity. |

## By month

Distinct dates in each month, per source and across all of them.

| Month | Mail | Messages | Calendar | Notes | Daily sheet | Conversations | Files | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 2 | 4 | 6 | 1 | 0 | 0 | 1 | 11 |
| 2025-02 | 8 | 12 | 8 | 1 | 0 | 0 | 1 | 21 |
| 2025-03 | 5 | 13 | 9 | 2 | 0 | 0 | 1 | 25 |
| 2025-04 | 4 | 10 | 6 | 1 | 0 | 0 | 0 | 18 |
| 2025-05 | 11 | 10 | 10 | 1 | 0 | 0 | 0 | 21 |
| 2025-06 | 8 | 10 | 8 | 3 | 0 | 0 | 1 | 18 |
| 2025-07 | 9 | 7 | 7 | 1 | 0 | 0 | 1 | 19 |
| 2025-08 | 10 | 13 | 11 | 3 | 0 | 0 | 1 | 23 |
| 2025-09 | 10 | 14 | 8 | 2 | 0 | 0 | 0 | 23 |
| 2025-10 | 9 | 14 | 10 | 3 | 0 | 0 | 0 | 22 |
| 2025-11 | 10 | 11 | 12 | 2 | 0 | 0 | 0 | 20 |
| 2025-12 | 8 | 16 | 7 | 1 | 0 | 0 | 1 | 23 |
| 2026-01 | 10 | 14 | 9 | 1 | 0 | 6 | 1 | 21 |
| 2026-02 | 9 | 15 | 12 | 2 | 8 | 6 | 2 | 25 |
| 2026-03 | 9 | 11 | 10 | 0 | 31 | 12 | 0 | 31 |
| 2026-04 | 2 | 12 | 7 | 0 | 13 | 6 | 0 | 14 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-09 `mail-power-001`: care@geyserpower.example | Geyser Power: your bill for December
- 2025-06-08 `mail-power-006`: care@geyserpower.example | Geyser Power: your bill for May
- 2025-09-13 `mail-kuri-006`: orders@kuripetsupplies.example | Kuri Pet Supplies: order K-36643 is ready to collect
- 2026-01-08 `mail-power-013`: care@geyserpower.example | Geyser Power: your bill for December
- 2026-04-08 `mail-power-016`: care@geyserpower.example | Geyser Power: your bill for March

**Messages**

- 2025-01-07 `conv-colleen-draper-m001`: conv-colleen-draper | Late tonight. Key is under the blue pot.
- 2025-05-30 `conv-ngaire-thompson-m018`: conv-ngaire-thompson | Bring her round, I have the dog shampoo.
- 2025-10-08 `conv-colleen-draper-m029`: conv-colleen-draper | I am at my sister's in Tauranga on Saturday till late. Could you give Tama his tea and let him out at nine?
- 2026-01-28 `conv-ngaire-thompson-m047`: conv-ngaire-thompson | I finished the book. It is in your letterbox.
- 2026-04-14 `conv-wiremu-parata-m104`: conv-wiremu-parata | Milk and ladder.

**Calendar**

- 2025-01-07 `evt-20250107-late-shift`: Late shift
- 2025-05-16 `evt-20250516-late-shift`: Late shift
- 2025-09-16 `evt-20250916-late-shift`: Late shift
- 2026-01-17 `evt-20260117-weekend-duty`: Weekend duty
- 2026-04-12 `evt-20260412-late-shift`: Late shift

**Notes**

- 2025-01-12 `note-numbers`: Numbers I can never find
- 2025-05-10 `note-harvest`: Harakeke: what Pania told us
- 2025-08-18 `note-kete-marama`: Kete for Marama's 60th
- 2025-10-09 `note-marama-60th-day`: Marama's 60th: on the day
- 2026-02-21 `note-tama-daily-sheet`: Tama, daily sheet

**Daily sheet**

- 2026-02-21 `note-tama-daily-sheet#line-1`: Sat 21 Feb | All his breakfast and all his tea. Up and down the back steps on his own, slowly. Clean. Slept through. Lay in the sun on the deck most of the afte
- 2026-03-05 `note-tama-daily-sheet#line-13`: Thu 5 Mar | All his breakfast, half his tea. Slow on the steps, but he did them himself. Clean. Woke once about one and settled again in twenty minutes. | good
- 2026-03-18 `note-tama-daily-sheet#line-26`: Wed 18 Mar | Late shift. All his breakfast, all his tea. I lifted his back end up the steps before I left. Clean when I got in. Slept through. | good
- 2026-03-31 `note-tama-daily-sheet#line-39`: Tue 31 Mar | All his breakfast and all his tea. Slow on the steps, but he did them himself. Clean. Slept through. Wagged at Colleen over the fence. | good
- 2026-04-13 `note-tama-daily-sheet#line-52`: Mon 13 Apr | Three quarters of his breakfast, all his tea. I had to lift him up the last step tonight. Clean. Slept through. | good (steps)

**Conversations**

- 2026-01-02 `note-conversations-2026#entry-1`: Friday 2 January 2026 | Hine: Happy new year. Before I go back to work, what falls due this year? The car, the dog, the house, all of it.
- 2026-02-19 `note-conversations-2026#entry-8`: Thursday 19 February 2026 | Hine: I'm seeing Ana tomorrow and I'll forget every question once I'm in that room. Is the food still doing anything. Are the inject
- 2026-03-05 `note-conversations-2026#entry-15`: Thursday 5 March 2026 | Hine: The union's sent something. What does it actually mean for me?
- 2026-03-25 `note-conversations-2026#entry-22`: Wednesday 25 March 2026 | Hine: Dentist done. Nothing needed, thank goodness. She says come back in six months.
- 2026-04-13 `note-conversations-2026#entry-30`: Monday 13 April 2026 | Hine: The back gutter's overflowing again. Is it still on my list?

**Files**

- 2025-01-12 `folder-house-car`: folder | House and car
- 2025-03-02 `file-lakes-run-gates`: file | Lakes run, gates and dogs.txt
- 2025-07-08 `file-dog-registration`: file | Dog registration 2025-26, Tama.txt
- 2025-12-05 `file-wof-december-2025`: file | WOF and service, December 2025.txt
- 2026-02-20 `file-tama-good-days-and-bad-days`: file | Lakeside Vets, Tama: good days and bad days.txt

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
