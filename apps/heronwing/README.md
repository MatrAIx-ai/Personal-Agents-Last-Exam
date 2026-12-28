# Heronwing Airways

Heronwing Airways is a fictional airline website for personal-agent travel
tasks. It mimics a major US airline's booking site and is built on a real
crawl of that site's fares and schedules between Atlanta (ATL) and New York
JFK, with a history from 2025-01-01 derived from the real data. All booking
and payment is simulated inside the App; nothing connects to a real airline.
The reference site and the source records are named in
`contribution/dataset.json`.

App id, package directory and tool prefix: `heronwing`.

## What it provides

- **Flight search** with the three fare products in the data (Main Cabin,
  Extra Legroom, First Class), priced per party in cash (taxes included) and
  in Heronwing Miles. Children pay 85% of the adult total. Search returns only
  flights that depart after the run's current time.
- **Booking** one-way or round trip (two one-way flights) for up to 9
  passengers with a simulated card, Heronwing Miles, or travel credit (the
  travel credit is applied first and the rest is charged to the card). Cash
  and travel credit bookings earn 5 miles per $1 of fare.
- **Fare rules**: First Class refunds to the original form of payment; Main
  Cabin and Extra Legroom refund as travel credit (cash bookings) or return
  the miles (award bookings); miles earned on a booking are clawed back on
  cancellation. The cancel preview always equals the applied refund.
- **Changes**: move a segment to another flight on the same route and cabin
  under the same confirmation code; a higher fare is charged to a card and a
  lower fare is returned as travel credit (or miles on award bookings).
- **Events** (Infra only, `env.apply_event`): `heronwing.flight.schedule_changed`,
  `heronwing.flight.cancelled` and `heronwing.fare.changed`, matched by flight
  number and service date. After a significant schedule change (3 hours or
  more) or an airline cancellation the traveler may move the segment at no
  charge or cancel for a refund to the original form of payment, whatever the
  cabin (modeled rule citing 14 CFR part 260). Affected trips carry a notice.
  Refused events change no business state and keep their reason in
  `event_records`. Example: `examples/scenario.json`.
- **Flight Status**: schedule facts only, including schedule changes and
  cancellations from events; terminal, gate and live position are
  always null.
- **Account**: miles and travel credit balances, a wallet ledger of every
  miles and travel credit movement, card charge and card refund, saved
  traveler profiles, preferences and past bookings.
- **Web pages** (`gui/`) on the shared PALE Web Host, reading and writing only
  through the `heronwing.*` MCP tools, so the pages and an agent see one
  state: book a trip (`#/`), results with the fare grid by cabin
  (`#/results`), passengers and payment (`#/book`), confirmation, My Trips
  with lookup by confirmation number and last name (`#/trips`), change
  (`#/trips/change`), cancel with the refund preview (`#/trips/cancel`),
  Flight Status (`#/status`) and the Heronwing Miles account (`#/account`).
  See `gui/README.md`. No photographs are included: the home page says
  "Photo not included" where the photograph would be; only the logo and icon
  are self-made.

## Data

One dataset, `dataset/`:

| File | Content | Provenance |
| --- | --- | --- |
| `snapshot.json` | 431 flights: ATL to JFK every date Dec 3, 2026 to Jan 3, 2027 (389); JFK to ATL on Wednesdays Dec 9, 16 and 23, 2026 (42) | Real, collected Dec 2 to 3, 2026; per-record source page, dates and method |
| `history.json` (built, not committed) | 2025-01-01 to 2026-12-02: ATL to JFK every date (8,717 flights), JFK to ATL Wednesdays only (1,404 flights) | Synthetic, `heronwing-history` 1.0.0, seed `heronwing-history-2025`; SHA-256 in `history.sha256` |
| `airports.json`, `fees.json` | Airport list for the search form; baggage fees and Main Cabin sub-fares (reference data, not sold) | Real |

Each derived date copies the real schedule of a drawn real December 2026 date
of the same weekday; each flight's cabin fares come jointly from one drawn
real observation of that flight, so every fare is a real fare step. Details,
parameters, the brand mapping and the notes for task authors (JFK to ATL
exists on Wednesdays only) are in `contribution/dataset.json`.

No photographs are included (see `assets/README.md`).

## Seeds

| File | User |
| --- | --- |
| `fixtures/seed-frequent.json` | `hwa-user-frequent`: 24 one-way trips ATL to JFK and back (Wednesdays), Jan 2025 to Nov 2026, two of them award trips |
| `fixtures/seed-family.json` | `hwa-user-family`: two adults and two children, 3 round trips returning on Wednesdays, four saved traveler profiles |
| `fixtures/seed-credit.json` | `hwa-user-credit`: 6 completed trips, the last on HWA 2420 Main Cabin on Nov 18, 2026, and an October cancellation that left $115.00 of travel credit (default seed) |
| `fixtures/minimal.json` | Smoke account with 60,000 miles and no bookings |

Seeds are built by replaying each user's history through the App's own
operations (`npm run seeds`), and each stays under the 2 MiB `env.load_seed`
cap. The seed time is 2026-12-01 09:00 Eastern time (`fixtures/clock.json`).

## Tools

| Tool | Purpose |
| --- | --- |
| `heronwing.catalog.get` | Airports, fare products and rules, fee reference data, data coverage |
| `heronwing.flights.search` | Priced flights for a route, date and party |
| `heronwing.account.get` | Balances, ledger, travelers, preferences, past bookings |
| `heronwing.bookings.create` | Book one-way or round trip |
| `heronwing.bookings.list` | My Trips |
| `heronwing.bookings.find` | Find by confirmation code and last name |
| `heronwing.bookings.cancel_preview` | Exact refund before cancelling |
| `heronwing.bookings.cancel` | Cancel with the previewed refund |
| `heronwing.bookings.change_options` | Change options with fare differences |
| `heronwing.bookings.change` | Move a segment to another flight |
| `heronwing.flights.status` | Schedule facts for a flight number and date |

Inputs and outputs are in `tools.json`, generated with the schemas by
`npm run contracts`.

## Commands

Run in this directory unless noted:

- `npm run history`: build `dataset/history.json` and check its hash.
- `npm test`: build the history, then the business tests.
- `npm run example`: the history task on the credit user.
- `npm run seeds:check`, `npm run contracts:check`: generated files are current.
- `npm run coverage` (`coverage:check`): the monthly coverage report by route
  and source, `evidence/coverage.json`.
- `npm run test:browser`: the web pages in a real browser (needs Playwright
  and the repository checkout).
- From the repository root: `npm run app:verify -- --app apps/heronwing`, and
  `node runtime/web/server.cjs --app heronwing --registry apps/heronwing/registry.json`
  to open the web pages.

## Not in this version

- Layout scores: no reference page could be opened from the build
  environment, so only the App pages are measured and no score is claimed
  (`evidence/layout/README.md`).
- Photographs: no photograph with a recorded open license is in the
  package.

## License

Code, generated data and App-written text are MIT (`LICENSE`). Data terms are
in `contribution/dataset.json`.
