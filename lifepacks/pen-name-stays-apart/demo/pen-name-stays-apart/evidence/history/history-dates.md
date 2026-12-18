# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Europe/London`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-09-14T19:30:00+01:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **419 distinct dates** across the four sources, from 2025-01-03 to 2026-09-14 (620 days; 201 of them have no record).
- 841 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-03.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/pen-name-stays-apart/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 255 | 255 | 213 | 2025-01-03 | 2026-09-12 | `ae2807fa9f1f7ffa095c93855b21eb6c6d047fb5c3160b472c7fbc5949549c8f` |
| Messages | `tasks/pen-name-stays-apart/environment/workspace/messages/seed.json` | sent_at | 361 | 361 | 146 | 2025-01-03 | 2026-09-14 | `96c72596dfcfda192f291836c51f91dbf8a52dd50e5e82fa13e5001125cc3dee` |
| Calendar | `tasks/pen-name-stays-apart/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 215 | 210 | 204 | 2025-01-07 | 2026-09-13 | `eb38c5341c30998864a7f33c291676d4e4d9bbaef6560f21cba1391d35169e1b` |
| Notes | `tasks/pen-name-stays-apart/environment/workspace/notes/seed.json` | created_at | 15 | 15 | 15 | 2025-01-03 | 2026-08-30 | `702668e2dd5e67b3b7a23564b26a1f309da004bcf1545edf47cb4bd18c9721f3` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 5 | Dated at or after the first session. They are scheduled entries, not history. |
| Contacts | 26 | Address-book cards. They carry the date the book was set up and are not dated activity. |
| Files | 10 | Two folders and eight documents, dated on the day each was filed, from 2025 to 2026. They are papers she keeps, not dated activity. |

## By month

Distinct dates in each month, per source and across all four.

| Month | Mail | Messages | Calendar | Notes | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 14 | 6 | 7 | 3 | 20 |
| 2025-02 | 11 | 6 | 11 | 0 | 18 |
| 2025-03 | 13 | 9 | 10 | 1 | 22 |
| 2025-04 | 10 | 7 | 10 | 1 | 20 |
| 2025-05 | 10 | 8 | 10 | 0 | 21 |
| 2025-06 | 10 | 6 | 8 | 0 | 17 |
| 2025-07 | 18 | 7 | 9 | 1 | 25 |
| 2025-08 | 19 | 7 | 8 | 1 | 24 |
| 2025-09 | 10 | 6 | 10 | 1 | 21 |
| 2025-10 | 8 | 7 | 13 | 0 | 22 |
| 2025-11 | 11 | 9 | 11 | 2 | 28 |
| 2025-12 | 4 | 7 | 6 | 0 | 16 |
| 2026-01 | 8 | 7 | 9 | 1 | 16 |
| 2026-02 | 10 | 7 | 12 | 1 | 21 |
| 2026-03 | 5 | 10 | 10 | 0 | 17 |
| 2026-04 | 10 | 8 | 13 | 0 | 24 |
| 2026-05 | 8 | 8 | 11 | 2 | 21 |
| 2026-06 | 12 | 6 | 10 | 0 | 21 |
| 2026-07 | 10 | 8 | 7 | 0 | 16 |
| 2026-08 | 7 | 4 | 13 | 1 | 19 |
| 2026-09 | 5 | 3 | 6 | 0 | 10 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-03 `m-reader-244`: stuart.hargreaves@postbox.example | A birthday present
- 2025-05-02 `m-reader-202`: elspeth.rasool@fellsidemail.example | From a slow reader
- 2025-08-30 `m-reader-114`: dorothy.oyelaran@dalesmail.example | The dog in The Keeper at Scar Point
- 2026-03-16 `m-post-058`: orders@rookandpage.example | Paperback window
- 2026-09-12 `m-reader-204`: colin.okonkwo@inkwellmail.example | A birthday present

**Messages**

- 2025-01-03 `conv-hafsa-qureshi-m001`: conv-hafsa-qureshi | Club social is at the Fleece after the last run of the month.
- 2025-05-28 `conv-sunita-rao-m005`: conv-sunita-rao | We are one down on Friday. Could you start at 07:00 and I will let you go at 15:00?
- 2025-11-13 `conv-nasreen-hussain-m016`: conv-nasreen-hussain | I have three. Ring you on Sunday.
- 2026-04-09 `conv-amina-hussain-m042`: conv-amina-hussain | Thank you. I am thirty-six and I feel every chapter of it.
- 2026-09-14 `conv-sunita-rao-m029`: conv-sunita-rao | Thank you. I owe you one.

**Calendar**

- 2025-01-07 `evt-20250107-call-rosalind`: Call with Rosalind
- 2025-06-11 `evt-20250611-late-shift`: Late shift
- 2025-11-15 `evt-20251115-invercraig-reading`: Juliet: Invercraig Book Days, reading and conversation
- 2026-04-16 `evt-20260416-late-shift`: Late shift
- 2026-09-13 `evt-20260913-on-call`: Weekend on call

**Notes**

- 2025-01-03 `note-rota`: Rota: how I keep it
- 2025-03-15 `note-porthaven`: Porthaven: what to take
- 2025-09-08 `note-rosalind-questions`: To ask Rosalind
- 2026-01-08 `note-conversations-2026`: Conversations with Zainab, 2026
- 2026-08-30 `note-meals`: This week

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
