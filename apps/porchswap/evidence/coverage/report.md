# Data coverage: Porchswap history, 2025 to 2026

Written by `node scripts/coverage.cjs --build` from `fixtures/history.json`; `--check` fails when this file no longer matches the data. Do not edit it by hand.

## Scope

- Dataset: `porchswap-history-2025-2026`, the file `fixtures/history.json` (SHA-256 `3f5e0d85c8d24661df1bd86ef7823f8329d328e473891dc658467e8a15661d53`). It is one account, Dana Okafor's, as Porchswap holds it on the morning of the fixture clock.
- Window: 2025-01-01 to 2026-12-31, the one `docs/submission-evidence.md` names. Fixture clock: `2026-11-18T09:00:00-08:00`.
- Counting: each record is counted once, on the calendar date of its own time in `America/Los_Angeles`. A date counts once however many records or sources fall on it.
- `fixtures/minimal.json` is not this dataset. It is the small fixture the package loads by default and the tests run on: 40 listings, with the account's `joined_at` on 9 January 2026 and its listings, offers, messages and orders from 7 February 2026. Its steps are replayed inside this history, so the two agree on what is open at the clock.

## Sources

| Records | Where in the file | Stable ID | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Members joined | `account, members[]` | `member_id` | `joined_at` | 24 | 24 | 2025-01-04 | 2026-11-12 |
| Listings posted | `listings[]` | `listing_id` | `created_at` | 142 | 134 | 2025-01-05 | 2026-11-16 |
| Listing changes | `listings[].history[] after the first row` | `listing_id and row` | `at` | 56 | 49 | 2025-01-05 | 2026-11-02 |
| Listings closed by their seller | `listings[] of other members` | `listing_id` | `closed_at` | 74 | 74 | 2025-01-21 | 2026-11-12 |
| Offers | `offers[]` | `offer_id` | `created_at` | 37 | 22 | 2025-02-12 | 2026-11-17 |
| Messages | `threads[].messages[]` | `message_id` | `at` | 223 | 84 | 2025-01-07 | 2026-11-18 |
| Pickups | `pickups[]` | `pickup_id` | `created_at` | 29 | 28 | 2025-01-08 | 2026-09-23 |
| Orders | `orders[]` | `order_id` | `paid_at` | 32 | 32 | 2025-01-07 | 2026-09-23 |
| Ledger rows | `ledger[]` | `ledger_id` | `at` | 76 | 70 | 2025-01-07 | 2026-09-25 |
| Payouts | `payouts[]` | `payout_id` | `requested_at` | 12 | 12 | 2025-01-13 | 2026-07-13 |
| Notices | `platform.notices[]` | `notice_id` | `at` | 7 | 7 | 2025-02-03 | 2026-11-10 |
| Notifications | `notifications[]` | `notification_id` | `at` | 22 | 8 | 2026-10-03 | 2026-11-18 |
| Login codes | `account.login_codes[]` | `code_id` | `issued_at` | 4 | 4 | 2025-06-03 | 2026-10-03 |
| Reports and blocks | `reports[], account.blocked[]` | `report_id, member_id` | `at` | 2 | 1 | 2025-07-19 | 2025-07-19 |

**740 records on 314 distinct dates**, from 2025-01-04 to 2026-11-18, in 23 of the window's 24 months. A ledger row and the order it belongs to are two records with one date.

## By month

| Month | Joined | Posted | Changes | Closed | Offers | Messages | Pickups | Orders | Ledger | Payouts | Notices | Notif. | Codes | Reports | Records | Distinct dates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 4 | 6 | 4 | 2 |  | 9 | 1 | 1 | 3 | 1 |  |  |  |  | 31 | 13 |
| 2025-02 | 2 | 5 | 3 | 2 | 2 | 11 | 2 | 2 | 5 | 1 | 1 |  |  |  | 36 | 14 |
| 2025-03 | 2 | 6 | 4 | 2 | 4 | 14 | 2 | 2 | 5 | 1 |  |  |  |  | 42 | 15 |
| 2025-04 | 1 | 5 | 2 | 4 |  | 12 | 2 | 2 | 5 | 1 |  |  |  |  | 34 | 14 |
| 2025-05 | 2 | 6 | 3 | 3 | 3 | 13 | 1 | 2 | 5 | 1 | 1 |  |  |  | 40 | 14 |
| 2025-06 | 2 | 6 | 3 | 6 | 3 | 15 | 3 | 2 | 4 |  |  |  | 1 |  | 45 | 19 |
| 2025-07 | 2 | 7 | 1 | 3 |  | 8 | 1 | 1 | 2 |  |  |  |  | 2 | 27 | 14 |
| 2025-08 | 2 | 5 | 4 | 4 | 2 | 9 | 2 | 2 | 5 | 1 | 1 |  |  |  | 37 | 17 |
| 2025-09 | 1 | 7 | 3 | 6 | 2 | 10 | 1 | 2 | 5 | 1 |  |  |  |  | 38 | 16 |
| 2025-10 | 2 | 6 | 4 | 2 |  | 8 | 2 | 2 | 4 |  |  |  |  |  | 30 | 14 |
| 2025-11 | 1 | 7 | 1 | 4 | 5 | 12 | 1 | 2 | 4 |  | 1 |  |  |  | 38 | 17 |
| 2025-12 |  | 5 | 5 | 5 |  | 11 | 2 | 2 | 5 | 1 |  |  | 1 |  | 37 | 13 |
| 2026-01 |  | 4 | 5 | 4 | 3 | 9 | 1 | 1 | 3 | 1 |  |  |  |  | 31 | 14 |
| 2026-02 | 1 | 4 | 3 | 3 | 2 | 8 | 2 | 1 | 3 | 1 |  |  |  |  | 28 | 9 |
| 2026-03 |  | 4 |  | 4 | 1 | 9 | 1 | 1 | 2 |  | 1 |  |  |  | 23 | 13 |
| 2026-04 |  | 4 |  | 4 | 2 | 7 | 1 | 1 | 2 |  |  |  |  |  | 21 | 9 |
| 2026-05 |  | 5 | 3 | 3 |  | 8 | 1 | 1 | 3 | 1 |  |  | 1 |  | 26 | 11 |
| 2026-06 |  | 4 | 4 | 2 |  | 10 | 2 | 2 | 4 |  |  |  |  |  | 28 | 10 |
| 2026-07 |  | 4 |  | 4 |  | 3 |  | 1 | 3 | 1 |  |  |  |  | 16 | 10 |
| 2026-08 |  | 5 |  | 1 |  | 4 |  | 1 | 2 |  |  |  |  |  | 13 | 9 |
| 2026-09 |  | 7 | 3 | 3 | 2 | 7 | 1 | 1 | 2 |  | 1 |  |  |  | 27 | 14 |
| 2026-10 | 1 | 16 |  | 2 | 2 | 13 |  |  |  |  |  | 10 | 1 |  | 45 | 21 |
| 2026-11 | 1 | 14 | 1 | 1 | 4 | 13 |  |  |  |  | 1 | 12 |  |  | 47 | 14 |
| 2026-12 |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 0 | 0 |

## Gaps and scheduled dates

- **1 to 3 January 2025.** The account joins on 2025-01-04; there is nothing of its own before that. Two members joined in 2024, before the window (see "Not counted").
- **After the fixture clock, 2026-11-18 to 2026-12-31.** Nothing in the file is dated after the clock: history is the past, and `validateSeed` refuses a record dated later than the clock it is loaded at. 2026-12 therefore has no records. That part of the window is covered only by times already scheduled in the data, listed here and not counted, and by what a Task adds with its own events (`env.apply_event`) or seed:
  - 2026-11-19 10:30: offer expires (`off-0035`)
  - 2026-11-19 19:15: offer expires (`off-0036`)
  - 2026-11-19 21:40: offer expires (`off-0037`)
  - 2026-12-05 19:00: ticket listing closes at the event (`lst-0135`)
  - 2026-12-12 19:30: ticket listing closes at the event (`lst-0133`)
  - 2026-12-20 20:00: ticket listing closes at the event (`lst-0134`)
  - 2026-12-20 20:00: ticket listing closes at the event (`lst-0136`)
- **No stretch of ten days or more is without a record** between the first record and the clock.
- **The account holder's own pauses.** Other members' listings fall in them, so they are not gaps in the file, but nothing of hers (a listing change, an offer, a message, an order, a payout) is dated in them. The longest: 35 days after 2026-08-15 (next on 2026-09-20); 31 days after 2026-06-09 (next on 2026-07-11); 24 days after 2025-09-14 (next on 2025-10-09); 24 days after 2026-02-16 (next on 2026-03-13). A shorter one, 16 days after 2025-07-19 (next on 2025-08-05), has its reason in the data: on 2 July 2025 she writes "We leave for the lake on the 20th" (`lst-0026`). The others are what a person who sells a few things a month and buys now and then looks like.

## Not counted

- `mem-gus` (members joined, 2024-09-17): before the window.
- `mem-imani` (members joined, 2024-11-02): before the window.
- Times that are deadlines or appointments and not events: `expires_at`, `pay_by`, `handoff_by`, `arrives_at`, a pickup's `starts_at`, a ticket's `event_at`.
- `threads[].created_at` and the first row of a listing's history: each is the time of a record already counted (the first message, the listing).
- Notifications older than 48 days before the clock are not in the file, as in the small fixture; the events that caused them are counted under their own source.

## Provenance

- Real records: 0. Synthetic records: 740 of 740. Nothing was collected from a real marketplace or a real person.
- Every member, listing, message, price and time is written out by hand in `scripts/history-source.cjs` (SHA-256 `1cb2bb18dabb1cd33ff30d6c0b3697efafc7af615f984894fb70027853891ef9`) and, for the 2026 story shared with the small fixture, `scripts/fixture-source.cjs` (SHA-256 `d5dac114e2b6396675a8151239a85f1c653f3ef9af45f7411250114c376f4a1d`). No record comes from a loop or a random draw.
- `scripts/build-history.cjs` replays those steps through the App's own tool and event handlers at each step's time. What a handler derives is derived the way a run derives it: an offer's `expires_at` is 48 hours after it was made, to the second; a ledger row carries the time of the payment or handoff that wrote it; a pickup message Dana sends is Porchswap's wording.
- Times people agree on (a pickup at 10:30, a show at 19:30) are on the minute. Porchswap's notices go out on a schedule, a second or two after 8:00. Everything else has whatever second it happened at.

## State at the clock

25 other members, 142 listings (19 the account holder's), 37 offers, 44 threads with 223 messages, 32 orders, 29 pickups, 76 ledger rows, 12 payouts, balance $375.50.

## Loading and reading it back

`node scripts/coverage.cjs --query` starts the public Core over MCP stdio, loads this file with `env.load_seed` at the fixture clock, and reads it back as the Agent, month by month and record by record. It also loads the history as it stood at earlier instants (`node scripts/build-history.cjs --as-of <time>`), which is what a Task whose first session is before the clock uses, and applies a member's event on top. The run is in `query.json` beside this file.

## Files

| File | What it is |
| --- | --- |
| `fixtures/history.json` | the dataset |
| `scripts/history-source.cjs` | its hand-written source for 2025 and the extra months of 2026 |
| `scripts/fixture-source.cjs` | the 2026 story it shares with the small fixture |
| `scripts/build-history.cjs` | the replay; `--check`, and `--as-of <time>` for the history at an earlier instant |
| `scripts/coverage.cjs` | this report (`--build`, `--check`) and the load and read demonstration (`--query`) |
| `evidence/coverage/report.json` | the same numbers for a program |
| `evidence/coverage/query.json` | the load and read run |
| `tests/history.test.cjs` | checks on the dataset: it replays, every cut is valid at its own clock, offsets, repeated text, fixed intervals |
