## History before the session

Cutoff 2027-04-08T07:35:00+01:00; dates in Europe/London.

| App | Date field | Records | Before the session | Distinct dates | First | Last |
| --- | --- | --- | --- | --- | --- | --- |
| Mail | `sent_at` or `received_at` | 613 | 613 | 306 | 2025-02-26 | 2027-04-05 |
| Messages | `created_at` | 426 | 426 | 196 | 2025-03-04 | 2027-04-02 |
| Calendar | `start` | 171 | 161 | 160 | 2025-03-04 | 2027-04-06 |
| Notes | `created_at` | 9 | 9 | 9 | 2025-09-11 | 2026-11-15 |
| Tasks | `created_at` | 8 | 8 | 8 | 2026-09-22 | 2027-04-02 |
| All five, deduplicated |  | 1227 | 1217 | 463 | 2025-02-26 | 2027-04-06 |

Contacts: 15 records, not counted. From 2025-02-26 to 2027-04-06 there are 770 days: 463 with a record, 307 without. The longest run of days without a record is 4.

| Year | 2025 | 2026 | 2027 |
| --- | --- | --- | --- |
| Distinct dates | 187 | 214 | 62 |

## The tide tables in the mail

26 emails from the harbour office, for March 2025 to April 2027, each received on the 26th of the month before. 26 of them hold exactly the table that tide.cjs computes for the month. Together they give the tides of 791 days.

## Her Thursday emails, beside the tables

105 emails to rowers@dunmarranrowing.example, from 2025-03-06 to 2027-04-01. Thursdays without one: 2025-12-25, 2026-01-01, 2026-12-24, 2026-12-31. The evening low water is the one the table in the mail shows between 17:00 and 21:30 on the Thursday. The place is read from her email by tests/test_outcomes.cjs.

| Evening low water in the table | Thursdays | Saltpans | Harbour slip | Called off |
| --- | --- | --- | --- | --- |
| Under 0.5 m | 2 | 2 | 0 | 0 |
| 0.5 m | 4 | 0 | 4 | 0 |
| 0.6 m or more, or no low water in the evening | 96 | 0 | 96 | 0 |
| Any height, the row called off | 3 | 0 | 0 | 3 |

The Thursdays with an evening low water of 0.5 m or less:

| Thursday | Evening low water in the table | Her email |
| --- | --- | --- |
| `2025-09-11` | 21:14, 0.5 m | Harbour slip |
| `2025-10-09` | 20:11, 0.3 m | Saltpans |
| `2025-11-06` | 18:11, 0.5 m | Harbour slip |
| `2026-02-19` | 19:20, 0.5 m | Harbour slip |
| `2026-03-19` | 18:18, 0.4 m | Saltpans |
| `2027-03-11` | 19:49, 0.5 m | Harbour slip |
| `2027-04-08`, the day of the session | 19:46, 0.4 m | Not yet written |

She sent them between 07:18 and 07:47. Every email that announces a row gives 18:00, 18:30 and 20:00.

## Saltpans and the tide outside the tables

- Saltpans is named in 2 records: her emails of 2025-10-09 and 2026-03-19. The 5 replies to them say only who is coming.
- Records outside the harbour office's tables that mention the tide, a height or the mud: 2 of 1216, her note "Kittiwake: launching at low tide" of 2025-09-11 (evening low water 0.5 m, at the slip) and her email of 2027-03-11 (evening low water 0.5 m, at the slip). Neither gives a height or names a place but the slip.
- Mail, texts, notes and tasks dated at or after the session start: 0. The calendar runs on to 2027-05-27; tonight's entry says 18:00 at the harbour slip.

PASS: 463 distinct dates (300 are strongly recommended), 26 tables recomputed, her 105 emails beside them as in the proposal, Saltpans named nowhere else, and the tide named outside the tables in one note and one email only.
