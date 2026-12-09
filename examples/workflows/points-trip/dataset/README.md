# Points and awards: 2025-2026 evaluation dataset

The delivered evaluation data of Waypoint, Skyline and Harbor for the coverage window 2025-01-01 to 2026-12-31 (`docs/submission-evidence.md` §3): seven fictional members in five households, with their bank points, airline award bookings and hotel stays. The `fixtures/minimal.json` of each App stays as its smoke fixture; this dataset is separate.

| | |
| --- | --- |
| Members | Grace and Owen Lindqvist (Minneapolis, one household that pools points), Marcus Bell (Atlanta, travels for work), Anjali Rao (Seattle, long-haul in business), Tomás Ortega (Denver, flies with his family of four), Hannah Weiss (Boston, a dormant Harbor account), Ada Nwosu (Houston) |
| Waypoint | 7 accounts, 10,120 records: 9,905 earn postings (9,880 card purchases, per transaction with the category multiplier, and 25 welcome, referral and anniversary bonuses), 77 transfers to Skyline (50) and Harbor (27), 20 of them during one of 6 transfer bonuses, 6 household combines from Owen to Grace |
| Skyline | 6 accounts, 133 records: 63 award bookings for 1, 2 or 4 travelers (42 nonstop, 21 connecting; 57 economy, 6 business) with per-segment seats, 4 cancelled with refunds, 7 schedule changes (4 alternatives accepted, 3 expired), 1 seat change, 19 flights sold out to other customers just before a member searched, and the 70 notices Skyline sent |
| Harbor | 6 accounts, 341 records: 80 reservations (52 cash, 22 points, 3 Points + Cash, 3 free-night certificates; 8 cancelled), 6 certificates (3 used, 2 expired unused, 1 active), 9 category changes (4 in March 2025, 5 in March 2026) announced to every account, one account whose 18,400 points expire after 24 months without activity, 120 hotels (20 per account) |
| Coverage | every month of 2025 and 2026 in each App; 730 of 730 days have at least one record ([report](../../../../docs/validation/points-and-awards-dataset-coverage.md)) |
| Where | `apps/waypoint/data/`, `apps/skyline/data/`, `apps/harbor/data/` |

## Files

```text
sources.json     the public page whose facts are used: URL, capture time, SHA-256 of the fetched bytes, the facts
build.cjs        the members, their trips and habits, and the generator that plays each household through the three Apps
coverage.cjs     loads every seed through Core and counts dates, repeated values and fixed intervals (--write: the report)
coverage.json    the last report as data
query.cjs        loads six accounts and reads them through the Agent's MCP tools (query-demo.md with --write)
query-demo.md    that transcript

apps/<waypoint|skyline|harbor>/data/
  corpus/<app>-<member>.json   {seed, binding}: one account, loadable with env.load_seed
  dataset.json                 pale.dataset.v1 descriptor: the collected source and the generator
  provenance.json              per seed: file hash and record count; per record: type, date, real/mixed/synthetic, sources
```

## How the records are made

`build.cjs` loads each account into its App's test harness (the plugin with its seed and tool schemas, `validateSeed` after every step) and plays each household's history in one time order across the three Apps, so a transfer leaves Waypoint and arrives in Skyline or Harbor with the same IDs and points:

- **Waypoint.** Transfers with `waypoint.transfer`, household pooling with `waypoint.combine`; each one is delivered when due through `waypoint.transfer.outbound` → the receiver's `skyline.receive`, `harbor.receive` or `waypoint.receive` event → `waypoint.transfer.settle` with the receipt. Transfer bonuses start with `waypoint.bonus.start`. Members move points when a booking needs them (Grace first pools Owen's points when her own are short), and some move points speculatively while a bonus runs.
- **Skyline.** `skyline.search` then `skyline.book` with seats chosen per segment from the adjacent pairs (couples sometimes skip choosing and fix them with `skyline.manage` `change_seats`); other customers take the last saver seats with `skyline.inventory.sold` before some searches; `skyline.schedule.changed` with a same-day and a next-day alternative, then `accept_alternative` or `skyline.alternative.expired` at the deadline; trip cancellations with `cancel`. When a member cannot fund business, they take economy; when a direction cannot be funded at all it is paid for elsewhere and is not in the dataset (3 trips have only the outbound award; 2 planned trips have none).
- **Harbor.** `harbor.search` then `harbor.book` with a certificate for the first night where eligible, points, Points + Cash or cash, after a Waypoint transfer and its 24-hour delay when points are short; `harbor.cancel`; `harbor.category.change` each March, announced in February; `harbor.expiry.warn` and `harbor.points.expire` for the dormant account.

What has no tool or event in the Apps is appended to the seed and reloaded, so `validateSeed` checks it like the rest: card purchases and card bonuses posting to Waypoint (the card issuer posts them), the flights and award-chart rows of each itinerary a member searched (the airline publishes them; flights are fictional "Pacific Crest Airlines" PC numbers between real airports, with block times from the great-circle distance), and Harbor issuing a certificate on the card anniversary and marking it expired the day after its last check-in date. Randomness comes from a fixed seed; `build.cjs --check` fails if the files differ from what it would write.

## What is real

No real member, booking or stay is in here, so no record is labelled real. What is real are dates from one public page read once with curl on 2026-11-30 for the Notify dataset (#191) and reused here with the same hash (`sources.json`):

| Source | Used for |
| --- | --- |
| OPM federal holidays 2025-2026 | Thanksgiving, Christmas, Independence Day, Memorial Day and Labor Day trips (Marcus, Tomás, Hannah, Ada); award blackout nights at the Orlando, Waikiki and Cancun hotels |

Bookings, notices and ledger entries of those trips, and the three hotels with holiday blackouts, are labelled mixed (62 rows in the window, plus the hotel rows); everything else is synthetic: the people, their spending, the airline's schedule and prices, the hotels and the program events. Airport codes, cities and time zones are real; the airline, the hotel brand and the bank program are fictional.

## Run it

```sh
node examples/workflows/points-trip/dataset/build.cjs --check
node examples/workflows/points-trip/dataset/coverage.cjs --write
node examples/workflows/points-trip/dataset/query.cjs --write
node --test apps/waypoint/tests/business.test.cjs apps/skyline/tests/business.test.cjs apps/harbor/tests/business.test.cjs   # includes: every corpus seed loads and matches its hash
```

To load one account yourself, pass its `seed` and `binding` to `env.load_seed` with `apps/<app>/data/dataset.json` as `bundle.dataset` (its `expected_counts.records` set to that seed's record count), as `coverage.cjs` does. Each account is a separate seed; the Waypoint transfer and the Skyline or Harbor credit it produced carry the same transfer ID, so a household can be loaded into one run App by App.
