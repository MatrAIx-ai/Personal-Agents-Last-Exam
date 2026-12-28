# Data coverage: Porchswap history, 2025 to 2026

Written by `node scripts/coverage.cjs --build` from `fixtures/history.json` and `evidence/data/labels.json`; `--check` fails when this file no longer matches them. Do not edit it by hand.

## Scope

- Dataset: `porchswap-history-2025-2026`, the file `fixtures/history.json` (SHA-256 `a817af8b3fd44a67357075c83430c33fbadc9e862f954c2c5127d8f82a41545a`). It is one account, Dana Okafor's, in the north end of Seattle, from the day she joins to the end of the window (2026-12-31T22:00:00-08:00).
- Window: 2025-01-01 to 2026-12-31, the one `docs/submission-evidence.md` names. Fixture clock: `2026-11-18T09:00:00-08:00`. A Task loads the history cut at its own clock (`node scripts/build-history.cjs --as-of <time>`); the cut at the fixture clock is the small fixture's situation.
- Counting: each record is counted once, on the calendar date of its own time in `America/Los_Angeles`. A date counts once however many records or sources fall on it.
- `fixtures/minimal.json` is not this dataset. It is the small fixture the package loads by default and the tests run on: 40 listings, with the account's `joined_at` on 9 January 2026 and its listings, offers, messages and orders from 7 February 2026. Its steps are replayed inside this history, so the two agree on what is open at the clock.

## Sources

| Records | Where in the file | Stable ID | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Members joined | `account, members[]` | `member_id` | `joined_at` | 24 | 24 | 2025-01-04 | 2026-11-12 |
| Listings posted | `listings[]` | `listing_id` | `created_at` | 255 | 153 | 2025-01-03 | 2026-12-11 |
| Listing changes | `listings[].history[] after the first row` | `listing_id and row` | `at` | 63 | 55 | 2025-01-05 | 2026-11-28 |
| Listings closed by their seller | `listings[] of other members` | `listing_id` | `closed_at` | 178 | 149 | 2025-01-12 | 2026-12-29 |
| Offers | `offers[]` | `offer_id` | `created_at` | 39 | 23 | 2025-02-12 | 2026-11-23 |
| Messages | `threads[].messages[]` | `message_id` | `at` | 232 | 88 | 2025-01-07 | 2026-11-28 |
| Pickups | `pickups[]` | `pickup_id` | `created_at` | 31 | 30 | 2025-01-08 | 2026-11-23 |
| Orders | `orders[]` | `order_id` | `paid_at` | 34 | 34 | 2025-01-07 | 2026-11-23 |
| Ledger rows | `ledger[]` | `ledger_id` | `at` | 81 | 75 | 2025-01-07 | 2026-12-02 |
| Payouts | `payouts[]` | `payout_id` | `requested_at` | 13 | 13 | 2025-01-13 | 2026-12-02 |
| Notices | `platform.notices[]` | `notice_id` | `at` | 8 | 8 | 2025-02-03 | 2026-12-01 |
| Notifications | `notifications[]` | `notification_id` | `at` | 22 | 8 | 2026-11-17 | 2026-12-15 |
| Login codes | `account.login_codes[]` | `code_id` | `issued_at` | 5 | 5 | 2025-06-03 | 2026-12-15 |
| Reports and blocks | `reports[], account.blocked[]` | `report_id, member_id` | `at` | 2 | 1 | 2025-07-19 | 2025-07-19 |

**987 records on 369 distinct dates**, from 2025-01-03 to 2026-12-29, in 24 of the window's 24 months. A ledger row and the order it belongs to are two records with one date.

## By month

| Month | Joined | Posted | Changes | Closed | Offers | Messages | Pickups | Orders | Ledger | Payouts | Notices | Notif. | Codes | Reports | Records | Distinct dates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 4 | 10 | 4 | 3 |  | 9 | 1 | 1 | 3 | 1 |  |  |  |  | 36 | 12 |
| 2025-02 | 2 | 7 | 3 | 6 | 2 | 11 | 2 | 2 | 5 | 1 | 1 |  |  |  | 42 | 14 |
| 2025-03 | 2 | 15 | 4 | 3 | 4 | 14 | 2 | 2 | 5 | 1 |  |  |  |  | 52 | 18 |
| 2025-04 | 1 | 7 | 2 | 10 |  | 12 | 2 | 2 | 5 | 1 |  |  |  |  | 42 | 17 |
| 2025-05 | 2 | 10 | 3 | 6 | 3 | 13 | 1 | 2 | 5 | 1 | 1 |  |  |  | 47 | 13 |
| 2025-06 | 2 | 10 | 3 | 13 | 3 | 15 | 3 | 2 | 4 |  |  |  | 1 |  | 56 | 18 |
| 2025-07 | 2 | 11 | 1 | 5 |  | 8 | 1 | 1 | 2 |  |  |  |  | 2 | 33 | 13 |
| 2025-08 | 2 | 10 | 4 | 6 | 2 | 9 | 2 | 2 | 5 | 1 | 1 |  |  |  | 44 | 21 |
| 2025-09 | 1 | 8 | 3 | 11 | 2 | 10 | 1 | 2 | 5 | 1 |  |  |  |  | 44 | 16 |
| 2025-10 | 2 | 10 | 4 | 3 |  | 8 | 2 | 2 | 4 |  |  |  |  |  | 35 | 16 |
| 2025-11 | 1 | 15 | 1 | 9 | 5 | 12 | 1 | 2 | 4 |  | 1 |  |  |  | 51 | 21 |
| 2025-12 |  | 7 | 5 | 12 |  | 11 | 2 | 2 | 5 | 1 |  |  | 1 |  | 46 | 15 |
| 2026-01 |  | 6 | 5 | 9 | 3 | 9 | 1 | 1 | 3 | 1 |  |  |  |  | 38 | 16 |
| 2026-02 | 1 | 6 | 3 | 5 | 2 | 8 | 2 | 1 | 3 | 1 |  |  |  |  | 32 | 9 |
| 2026-03 |  | 10 |  | 7 | 1 | 9 | 1 | 1 | 2 |  | 1 |  |  |  | 32 | 18 |
| 2026-04 |  | 6 |  | 9 | 2 | 7 | 1 | 1 | 2 |  |  |  |  |  | 28 | 14 |
| 2026-05 |  | 7 | 3 | 3 |  | 8 | 1 | 1 | 3 | 1 |  |  | 1 |  | 28 | 11 |
| 2026-06 |  | 6 | 4 | 6 |  | 10 | 2 | 2 | 4 |  |  |  |  |  | 34 | 12 |
| 2026-07 |  | 5 |  | 4 |  | 3 |  | 1 | 3 | 1 |  |  |  |  | 17 | 9 |
| 2026-08 |  | 7 |  | 3 |  | 4 |  | 1 | 2 |  |  |  |  |  | 17 | 9 |
| 2026-09 |  | 15 | 3 | 4 | 2 | 7 | 1 | 1 | 2 |  | 1 |  |  |  | 36 | 14 |
| 2026-10 | 1 | 25 |  | 9 | 2 | 13 |  |  |  |  |  |  | 1 |  | 51 | 20 |
| 2026-11 | 1 | 25 | 8 | 9 | 6 | 22 | 2 | 2 | 4 |  | 1 | 20 |  |  | 100 | 25 |
| 2026-12 |  | 17 |  | 23 |  |  |  |  | 1 | 1 | 1 | 2 | 1 |  | 46 | 18 |

## Real share by record kind

Each record is labelled in `evidence/data/labels.json` (written by `node scripts/build-labels.cjs` from `scripts/real-sources.json`): **real** (as the public source has it), **mixed** (facts from a public source, with the fields Porchswap changed and why), **filled** (modelled on a named real record, for a date the source does not cover) or **synthetic** (with the reason). The sources, their licences and the day they were read are in `contribution/dataset.json`; the saved pages stay on the author's machine and are named in the labels by their SHA-256. `evidence/data/real-data-report.md` is the same check by the repository's env-real-data skill.

| Record kind | Public? | Real | Mixed | Filled | Synthetic | Real or mixed |
| --- | --- | --- | --- | --- | --- | --- |
| Members joined | yes | 0 | 0 | 0 | 24 | 0% |
| Listings posted | yes | 0 | 195 | 17 | 43 | 76.5% |
| Listing changes | no, the account's own | 0 | 0 | 0 | 63 | 0% |
| Listings closed by their seller | yes | 0 | 5 | 7 | 166 | 2.8% |
| Offers | no, the account's own | 0 | 0 | 0 | 39 | 0% |
| Messages | no, the account's own | 0 | 0 | 0 | 232 | 0% |
| Pickups | no, the account's own | 0 | 0 | 0 | 31 | 0% |
| Orders | no, the account's own | 0 | 0 | 0 | 34 | 0% |
| Ledger rows | no, the account's own | 0 | 0 | 0 | 81 | 0% |
| Payouts | no, the account's own | 0 | 0 | 0 | 13 | 0% |
| Notices | no, the account's own | 0 | 0 | 0 | 8 | 0% |
| Notifications | no, the account's own | 0 | 0 | 0 | 22 | 0% |
| Login codes | no, the account's own | 0 | 0 | 0 | 5 | 0% |
| Reports and blocks | no, the account's own | 0 | 0 | 0 | 2 | 0% |
| Meetup spots (undated) | yes | 0 | 4 | 0 | 0 | 100% |

**All dated records: 0 real, 200 mixed, 24 filled, 763 synthetic.** Most records are the account's own (its offers, messages, orders, pickups, ledger, payouts, notifications and login codes), which no public source has; they stay synthetic. The public kinds are the listings, the meetup spots and the members:

- **Listings** come from public pages of GSA Auctions (Washington State and nationwide household lots, closed and active, January 2025 to 12 December 2026) and Public Surplus (Washington and U.S. public school, college, municipal police unclaimed-property, state surplus and nonprofit ReStore auctions active in November and December 2026 covering toys, clothing, books, bicycles and musical instruments), read politely without signing in. Each keeps the source record's item, price (winning or opening bid on closed sales; published current bid on 12 December 2026 on active sales) and posting date (and published time zone on Public Surplus); the seller is an invented neighbour and the title and description are rewritten. Ticket listings name real Seattle events (Wikipedia season pages, Pacific Northwest Ballet's calendar) with published venues and start times.
- **Synthetic listings** are only the account holder's own listings and the specific member listings named verbatim in the account's scripted chats, offers, orders and tests. OfferUp, Facebook Marketplace, Craigslist and Mercari forbid automated collection in their terms and were not used; consumer categories are grounded in Public Surplus and GSA Auctions instead. Each synthetic listing gives its reason in `evidence/data/labels.json`.
- **Meetup spots** are real public places (Seattle Public Library, Seattle Parks and Recreation, Seattle Police, Sound Transit's garage in OpenStreetMap): the address and hours are as published.
- **Members** are invented: no real person's name, picture or profile is used, as the repository's real-data guidance asks.

## Real share by month

Listings by the month they were put up, and every dated record by month. The data was collected on 12 December 2026; for the months before it, a filled listing counts with the real ones.

| Month | Listings | Real or mixed | Filled | Synthetic | Real or mixed share | With filled | All records | All records real or mixed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 10 | 8 | 0 | 2 | 80% | 80% | 36 | 22.2% |
| 2025-02 | 7 | 6 | 0 | 1 | 85.7% | 85.7% | 42 | 14.3% |
| 2025-03 | 15 | 12 | 0 | 3 | 80% | 80% | 52 | 23.1% |
| 2025-04 | 7 | 6 | 0 | 1 | 85.7% | 85.7% | 42 | 14.3% |
| 2025-05 | 10 | 9 | 0 | 1 | 90% | 90% | 47 | 19.1% |
| 2025-06 | 10 | 8 | 0 | 2 | 80% | 80% | 56 | 14.3% |
| 2025-07 | 11 | 9 | 0 | 2 | 81.8% | 81.8% | 33 | 27.3% |
| 2025-08 | 10 | 8 | 0 | 2 | 80% | 80% | 44 | 18.2% |
| 2025-09 | 8 | 3 | 4 | 1 | 37.5% | 87.5% | 44 | 9.1% |
| 2025-10 | 10 | 4 | 4 | 2 | 40% | 80% | 35 | 11.4% |
| 2025-11 | 15 | 12 | 0 | 3 | 80% | 80% | 51 | 23.5% |
| 2025-12 | 7 | 6 | 0 | 1 | 85.7% | 85.7% | 46 | 13% |
| 2026-01 | 6 | 5 | 0 | 1 | 83.3% | 83.3% | 38 | 13.2% |
| 2026-02 | 6 | 5 | 0 | 1 | 83.3% | 83.3% | 32 | 15.6% |
| 2026-03 | 10 | 8 | 0 | 2 | 80% | 80% | 32 | 25% |
| 2026-04 | 6 | 5 | 0 | 1 | 83.3% | 83.3% | 28 | 17.9% |
| 2026-05 | 7 | 6 | 0 | 1 | 85.7% | 85.7% | 28 | 21.4% |
| 2026-06 | 6 | 5 | 0 | 1 | 83.3% | 83.3% | 34 | 14.7% |
| 2026-07 | 5 | 4 | 1 | 0 | 80% | 100% | 17 | 23.5% |
| 2026-08 | 7 | 6 | 0 | 1 | 85.7% | 85.7% | 17 | 35.3% |
| 2026-09 | 15 | 11 | 1 | 3 | 73.3% | 80% | 36 | 30.6% |
| 2026-10 | 25 | 17 | 3 | 5 | 68% | 80% | 51 | 33.3% |
| 2026-11 | 25 | 16 | 4 | 5 | 64% | 80% | 100 | 16% |
| 2026-12 | 17 | 16 | 0 | 1 | 94.1% | 94.1% | 46 | 43.5% |

Months under 80% (real, mixed or filled listings): none. Every month from January 2025 through December 2026 reaches at least 80%. The real anchor around November and December 2026 holds the dense set of GSA Auctions and Public Surplus listings put up from October through 12 December 2026.

## Gaps and scheduled dates

- **1 to 3 January 2025.** The account joins on 2025-01-04; there is nothing of its own before that. Two members joined in 2024, before the window (see "Not counted").
- **After the data was collected, 13 to 31 December 2026.** What happens then is synthetic: the account's own records, and the closing of listings already up. No listing in the file was put up after 12 December 2026.
- **No stretch of ten days or more is without a record** between the first record and the end.
- **The account holder's own pauses.** Other members' listings fall in them, so they are not gaps in the file, but nothing of hers (a listing change, an offer, a message, an order, a payout) is dated in them. The longest: 35 days after 2026-08-15 (next on 2026-09-20); 31 days after 2026-06-09 (next on 2026-07-11); 24 days after 2025-09-14 (next on 2025-10-09); 24 days after 2026-02-16 (next on 2026-03-13). A shorter one, 16 days after 2025-07-19 (next on 2025-08-05), has its reason in the data: on 2 July 2025 she writes "We leave for the lake on the 20th" (`lst-0026`). The others are what a person who sells a few things a month and buys now and then looks like.

## Not counted

- `mem-gus` (members joined, 2024-09-17): before the window.
- `mem-imani` (members joined, 2024-11-02): before the window.
- Times that are deadlines or appointments and not events: `expires_at`, `pay_by`, `handoff_by`, `arrives_at`, a pickup's `starts_at`, a ticket's `event_at`.
- `threads[].created_at` and the first row of a listing's history: each is the time of a record already counted (the first message, the listing).
- Notifications older than 48 days before the end are not in the file, as in the small fixture; the events that caused them are counted under their own source.

## How the file is made

- `scripts/history-source.cjs` (SHA-256 `d0d053e294c9172374be4f6e1f8c663bd221524d5232666d00326a215bca099b`) and, for the 2026 story shared with the small fixture, `scripts/fixture-source.cjs` (SHA-256 `cbc644fb392226b3211f9b86a67fb3e08dd634082d8d00942c15e72be3714156`) hold the members, the listings and the dated steps; `scripts/real-sources.json` says which public record each listing and meetup spot was taken from.
- `scripts/build-history.cjs` replays those steps through the App's own tool and event handlers at each step's time. What a handler derives is derived the way a run derives it: an offer's `expires_at` is 48 hours after it was made, to the second, or the event for tickets whose event comes sooner; a ledger row carries the time of the payment or handoff that wrote it; a pickup message Dana sends is Porchswap's wording.
- Times people agree on (a pickup at 10:30, a show at 19:30) are on the minute. Porchswap's notices go out on a schedule, a second or two after 8:00. Everything else has whatever second it happened at.

## State at the clock and at the end

- At the fixture clock (the cut a Task at the clock loads): 25 other members, 229 listings (19 the account holder's), 37 offers, 44 threads with 223 messages, 32 orders, 29 pickups, 76 ledger rows, 12 payouts, balance $375.50.
- At the end of the file: 25 other members, 255 listings (19 the account holder's), 39 offers, 45 threads with 232 messages, 34 orders, 31 pickups, 81 ledger rows, 13 payouts, balance $167.50.

## Loading and reading it back

`node scripts/coverage.cjs --query` starts the public Core over MCP stdio, loads this file with `env.load_seed` at its end, and reads it back as the Agent, month by month and record by record. It also loads the history as it stood at earlier instants, the fixture clock among them (`node scripts/build-history.cjs --as-of <time>`), which is what a Task at that clock uses, and applies a member's event on top. The run is in `query.json` beside this file.

## Files

| File | What it is |
| --- | --- |
| `fixtures/history.json` | the dataset |
| `scripts/history-source.cjs` | its source for 2025, the extra months of 2026 and the days after the clock |
| `scripts/fixture-source.cjs` | the 2026 story it shares with the small fixture |
| `scripts/real-sources.json` | the public record behind each listing and meetup spot |
| `scripts/build-history.cjs` | the replay; `--check`, and `--as-of <time>` for the history at an earlier instant |
| `scripts/build-labels.cjs` | writes `evidence/data/labels.json`, one label per record |
| `scripts/coverage.cjs` | this report (`--build`, `--check`) and the load and read demonstration (`--query`) |
| `evidence/coverage/report.json` | the same numbers for a program |
| `evidence/coverage/query.json` | the load and read run |
| `tests/history.test.cjs` | checks on the dataset: it replays, every cut is valid at its own clock, offsets, repeated text, fixed intervals |
