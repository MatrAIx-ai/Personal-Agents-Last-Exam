# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Europe/London`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-06-24T18:30:00+01:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **314 distinct dates** across the five App sources, from 2025-01-01 to 2026-06-23 (539 days; 225 of them have no record).
- Her earlier conversations with the assistant are text-only history: 65 conversations on 65 dates, from 2025-01-08 to 2026-06-21. With them the count is 358 distinct dates. The agent is shown none of them and searches them through the user chat.
- 587 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-01.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/leave-job-with-what-is-hers/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 160 | 160 | 153 | 2025-01-01 | 2026-06-23 | `5b29cf62dbd8ed5e5300acae57089a467ce2ac19a535a655a180d1384ec1aa5c` |
| Messages | `tasks/leave-job-with-what-is-hers/environment/workspace/messages/seed.json` | sent_at | 274 | 274 | 115 | 2025-01-07 | 2026-06-23 | `2f972eb1257022baa78bf988197b3200ac8039a8c9c97c6fbe3fa27366c93203` |
| Calendar | `tasks/leave-job-with-what-is-hers/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 90 | 81 | 81 | 2025-01-08 | 2026-06-20 | `fd5138075ce91cc74b2f3b4a02db74c2cc5ca120c8881be17f8850e072169e2a` |
| Files | `tasks/leave-job-with-what-is-hers/environment/workspace/files/seed.json` | created_at of a file or folder | 60 | 60 | 25 | 2025-01-08 | 2026-06-22 | `9e3d5a98f4b68c484d56a6c9d1eb7b937d172785194ac2ce116693f1461bf2d4` |
| Inkwell | `tasks/leave-job-with-what-is-hers/environment/workspace/inkwell/seed.json` | created_at of an envelope, signed_at of a signature, created_at of a permission | 12 | 12 | 10 | 2025-08-18 | 2026-06-22 | `27545fc4dae597d1c26cdd006974d13be5dab4a3a8a9fe83094f6a89145b48be` |
| Earlier conversations | `tasks/leave-job-with-what-is-hers/context/user/history.json` | at (when she opened the conversation) | 65 | 65 | 65 | 2025-01-08 | 2026-06-21 | `3abfb9c3e05ad8bb952e56730732bd3eebd32eab1e2f9e72280875087e81955d` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 9 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across the five App sources.

| Month | Mail | Messages | Calendar | Files | Inkwell | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 8 | 6 | 5 | 1 | 0 | 4 | 19 |
| 2025-02 | 7 | 7 | 4 | 0 | 0 | 3 | 17 |
| 2025-03 | 7 | 5 | 4 | 0 | 0 | 2 | 14 |
| 2025-04 | 7 | 5 | 4 | 0 | 0 | 3 | 15 |
| 2025-05 | 9 | 2 | 4 | 0 | 0 | 3 | 14 |
| 2025-06 | 8 | 6 | 4 | 0 | 0 | 3 | 18 |
| 2025-07 | 7 | 4 | 3 | 0 | 0 | 4 | 14 |
| 2025-08 | 9 | 6 | 3 | 0 | 3 | 3 | 16 |
| 2025-09 | 9 | 5 | 5 | 0 | 0 | 4 | 16 |
| 2025-10 | 5 | 9 | 5 | 0 | 0 | 4 | 18 |
| 2025-11 | 9 | 4 | 4 | 0 | 0 | 3 | 16 |
| 2025-12 | 9 | 6 | 4 | 0 | 0 | 3 | 18 |
| 2026-01 | 10 | 6 | 4 | 2 | 0 | 3 | 20 |
| 2026-02 | 6 | 8 | 4 | 4 | 2 | 5 | 18 |
| 2026-03 | 9 | 6 | 5 | 2 | 0 | 3 | 18 |
| 2026-04 | 9 | 6 | 5 | 3 | 0 | 3 | 17 |
| 2026-05 | 13 | 9 | 7 | 4 | 0 | 5 | 23 |
| 2026-06 | 12 | 15 | 7 | 9 | 5 | 7 | 23 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-01 `mail-cinema-2025-01-01`: programme@lanterncinema.example | Lantern Cinema: January
- 2025-06-03 `mail-to-jess-2025-06-03`: aaliyah@rahmanpost.example | Re: Lisbon
- 2025-11-07 `mail-cinema-2025-11-07`: programme@lanterncinema.example | Lantern Cinema: November
- 2026-03-21 `mail-library-2026-03-21`: loans@southsidelibrary.example | Due back in a week
- 2026-06-23 `mail-run-2026-06-23`: entries@canalrun.example | You're in: Canal Run 2026

**Messages**

- 2025-01-07 `conv-dan-whitlock-m001`: conv-dan-whitlock | Saltmarsh moved to eleven tomorrow. Bring the round loaf label, not the square one.
- 2025-06-22 `conv-farida-rahman-m010`: conv-farida-rahman | His mother asked for my rice recipe
- 2025-11-26 `conv-tomasz-wrona-m014`: conv-tomasz-wrona | Kestrel's size chart works on phones.
- 2026-04-17 `conv-marian-cole-m007`: conv-marian-cole | Eleven, at the hall café. Tea.
- 2026-06-23 `conv-tomasz-wrona-m032`: conv-tomasz-wrona | Nothing. People who need me have my own one.

**Calendar**

- 2025-01-08 `evt-20250108-saltmarsh-labels`: Saltmarsh Bakery: labels, round two
- 2025-05-30 `evt-20250530-letterpress-1`: Letterpress course, day one
- 2025-10-30 `evt-20251030-kestrel-kickoff`: Kestrel Cycles: kickoff
- 2026-03-26 `evt-20260326-harbor-menus`: Harbor: menus
- 2026-06-20 `evt-20260620-shed-nine`: Shed Nine: see the desk

**Files**

- 2025-01-08 `d-01`: folder | Personal
- 2026-01-10 `f-213`: file | Payslip 2025-12
- 2026-02-27 `f-227`: file | Payslip 2026-02
- 2026-06-04 `f-332`: file | Harbor colour sheet
- 2026-06-22 `d-04`: folder | Handover

**Inkwell**

- 2025-08-18 `env-dlt-tenancy-2025`: received | Tenancy renewal, Flat 6, 18 Cotton Row
- 2025-08-21 `sig-0002`: signed by the counterparty | Tenancy renewal, Flat 6, 18 Cotton Row
- 2026-02-17 `sig-0004`: signed by the counterparty | Pay letter, February 2026
- 2026-06-09 `sig-0005`: signed by the owner | Professional indemnity: proposal
- 2026-06-22 `sig-0008`: signed by the counterparty | Desk 14, Shed Nine

**Earlier conversations**

- 2025-01-08 `talk-2025-01-08`: Set up my files. A folder called Personal, with Documents in it. | Done. Personal, with Documents inside.
- 2025-06-19 `talk-2025-06-19`: What do you wear to meet your sister's future parents-in-law? | Something you can eat in. Dinner is on Saturday at seven, at Marchmont Rooms.
- 2025-10-29 `talk-2025-10-29`: Kestrel kickoff tomorrow at ten. Agenda, five lines. | Who's who. What the shop is for. What stays. Dates to Christmas. What we need from Owen, and by when.
- 2026-03-16 `talk-2026-03-16`: If I ever worked for myself, what would I need on the first day? | An account for the business, insurance, and something to show people.
- 2026-06-21 `talk-2026-06-21`: The desk is in Inkwell. Read it to me. | Desk 14 from 1 July, £140 a month with a locker and post, one month's notice by email.

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 14 October 2025.
