# Points and awards: 2025-2026 evaluation dataset

The delivered evaluation data of Waypoint, Skyline and Harbor for the coverage window 2025-01-01 to 2026-12-31 (`docs/submission-evidence.md` §3): seven fictional members in five households, with their bank points, airline award bookings and hotel stays. The `fixtures/minimal.json` of each App stays as its smoke fixture; this dataset is separate.

| | |
| --- | --- |
| Members | Grace and Owen Lindqvist (Minneapolis, one household that pools points), Marcus Bell (Atlanta, travels for work), Anjali Rao (Seattle, long-haul in business), Tomás Ortega (Denver, flies with his family of four), Hannah Weiss (Boston, a dormant Harbor account), Ada Nwosu (Houston) |
| Waypoint | 7 accounts, 10,100 records: 9,905 earn postings (9,880 card purchases, per transaction with the category multiplier, and 25 welcome, referral and anniversary bonuses), 67 transfers to Skyline (36) and Harbor (31), 24 of them during one of 6 transfer bonuses, 6 household combines from Owen to Grace |
| Skyline | 6 accounts, 149 records: 70 award bookings, 35 round trips each booked both ways, for 1, 2 or 4 travelers (46 nonstop, 24 connecting; 65 economy, 5 business) with per-segment seats; 2 trips cancelled both ways with refunds, 9 schedule changes (5 alternatives accepted, 4 expired), 1 seat change, 5 flights sold out to other customers just before a member searched, and the 79 notices Skyline sent |
| Harbor | 6 accounts, 355 records: 87 reservations (55 cash, 26 points, 3 Points + Cash, 3 free-night certificates; 10 cancelled), 6 certificates (3 used, 2 expired unused, 1 active), 9 category changes (4 in March 2025, 5 in March 2026) announced to every account, one account whose 18,400 points expire after 24 months without activity, 120 hotels (20 per account) |
| Coverage | every month of 2025 and 2026 in each App; 730 of 730 days have at least one record ([report](../../../../docs/validation/points-and-awards-dataset-coverage.md)) |
| Where | `apps/waypoint/data/`, `apps/skyline/data/`, `apps/harbor/data/` |

## Files

```text
sources.json     the public page whose facts are used: URL, capture time, SHA-256 of the fetched bytes, the facts
build.cjs        the members, their trips and habits, and the generator that plays each household through the three Apps
plans.json       trip plans that changed before booking or were not booked, with the reason (written by build.cjs)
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
- **Skyline.** A round trip is planned before anything is booked: `skyline.search` for both directions and every traveler, then the points for both are covered first (a Waypoint transfer, Owen's pooled points for Grace, or, when still short, planning again during the next Skyline transfer bonus; business becomes economy if that is what the points allow). Only then the outbound is booked with `skyline.book` and the return a little later, the return's points held meanwhile; a trip the points cannot cover is not booked at all. Bookings use seats chosen per segment from the adjacent pairs (couples sometimes skip choosing and fix them with `skyline.manage` `change_seats`); other customers take the last saver seats with `skyline.inventory.sold` before some searches; `skyline.schedule.changed` with a same-day and a next-day alternative, then `accept_alternative` or `skyline.alternative.expired` at the deadline; a called-off trip cancels both directions with `cancel`. The 5 plans that changed or were not booked are listed with their reason in [`plans.json`](plans.json) and the coverage report: Anjali's two Tokyo trips flown in economy where business was planned (both ways in 2025, the outbound in 2026), Grace and Owen's Lisbon trip planned again during the March 2025 transfer bonus, and 2 trips not booked (Hannah's Labor Day trip to Denver and the Ortegas' Thanksgiving 2026 trip for four), which the members pay for in cash outside the dataset. No trip is booked one way only.
- **Harbor.** `harbor.search` then `harbor.book` with a certificate for the first night where eligible, points, Points + Cash or cash, after a Waypoint transfer and its 24-hour delay when points are short; `harbor.cancel`; `harbor.category.change` each March, announced in February; `harbor.expiry.warn` and `harbor.points.expire` for the dormant account.

What has no tool or event in the Apps is appended to the seed and reloaded, so `validateSeed` checks it like the rest: card purchases and card bonuses posting to Waypoint (the card issuer posts them), the flights and award-chart rows of each itinerary a member searched (the airline publishes them; flights are fictional "Pacific Crest Airlines" PC numbers between real airports, with block times from the great-circle distance), and Harbor issuing a certificate on the card anniversary and marking it expired the day after its last check-in date. Randomness comes from a fixed seed, drawn in a fixed order (the departure slots are picked with a seeded shuffle, not a random sort comparator), so the output does not depend on how the JavaScript engine sorts; `build.cjs --check` fails if the files differ from what it would write.

## What is real

No real member, booking or stay is in here, so no record is labelled real. What is real are the dates of one public page, read once with curl on 2026-11-30 for the Notify dataset (#191) and reused here with the same hash, and the airports of an open register, queried once on 2026-12-19 (`sources.json`):

| Source | Used for |
| --- | --- |
| OPM federal holidays 2025-2026 | Thanksgiving, Christmas, Independence Day, Memorial Day and Labor Day trips (Marcus, Tomás, Hannah, Ada); award blackout nights at the Orlando, Waikiki and Cancun hotels |
| Wikidata airports (CC0), 18 airports by IATA code | Skyline's airport table: code, served city and the coordinates that size the flight times. The IANA time zone is not on that page and is set in `build.cjs`; for JFK and CUN the seed prints the short city name |

Bookings, notices and ledger entries of those trips, the three hotels with holiday blackouts and the airports are labelled mixed (66 dated rows in the window, plus 18 hotel rows and 108 airport rows); everything else is synthetic: the people, their spending, the airline's schedule and prices, the hotels and the program events. The airline, the hotel brand and the bank program are fictional.

Every record of every kind has a row in `apps/<app>/data/provenance.json` with its label, its sources and, when it is not real, a reason. `coverage.cjs --write` counts them by record kind and by month into `apps/<app>/data/real-share.md`. Which record kinds the originals publish is in `apps/<app>/evidence/data/record-kinds.md`.

Version 1.1.0 (2026-12-13) rewords the notices Skyline and Harbor write (dates, airports, amounts and cards as their pages show them); records, dates and counts are those of 1.0.0. Version 1.2.0 (2026-12-19) starts a hotel stay on the day the outbound flight lands (12 Harbor stays are one night shorter), reads the airports from the register and labels every record kind; Waypoint's and Skyline's seeds are byte-identical to 1.1.0. Version 1.3.0 (2026-12-21) makes the hotel follow the flights after an accepted schedule change: for a longer trip the member books the extra night (Anjali in Tokyo, Grace in New York), and a stay with a night the trip no longer has is cancelled and booked again (Marcus in Orlando). Harbor gains 3 reservations and their notices; points balances, Waypoint's and Skyline's seeds are unchanged. `coverage.cjs` now checks that every stay between two booked directions starts the day the outbound lands and ends the day the return leaves.

## Run it

```sh
node examples/workflows/points-trip/dataset/build.cjs --check
node examples/workflows/points-trip/dataset/coverage.cjs --write
node examples/workflows/points-trip/dataset/query.cjs --write
node --test apps/waypoint/tests/business.test.cjs apps/skyline/tests/business.test.cjs apps/harbor/tests/business.test.cjs   # includes: every corpus seed loads and matches its hash
```

To load one account yourself, pass its `seed` and `binding` to `env.load_seed` with `apps/<app>/data/dataset.json` as `bundle.dataset` (its `expected_counts.records` set to that seed's record count), as `coverage.cjs` does. Each account is a separate seed; the Waypoint transfer and the Skyline or Harbor credit it produced carry the same transfer ID, so a household can be loaded into one run App by App.
