# Roadmere Car Rental

Roadmere Car Rental is a fictional car rental website for personal-agent travel
tasks. It mimics hertz.com and is built on a real crawl of that site's rates at
Washington DC Union Station, with a history from 2025-01-01 derived from the
real data. All booking and payment is simulated inside the App; nothing
connects to the reference site. The source records are described in
`contribution/dataset.json`.

App id, package directory and tool prefix: `roadmere`.

## What it provides

- **Car search** at the one location, Washington DC Union Station
  (`WAS-UNION`), with per-class Pay Now and Pay Later totals for the requested
  window and driver age. Search accepts only pickup times after the run's
  current time.
- **Itemized quotes**: base rate, Pay Now discount, extras, Additional Driver
  lines, young driver fee (per driver under 25), one-way fee, $1.59 vehicle
  license fee, 12% tax, deposit authorization and Roadmere Rewards points. A
  3-day quote with no extras equals the crawled checkout total to the cent.
  Billing days use a 29-minute grace period.
- **Booking** with driver details, additional drivers and a simulated card.
  Pay Now prepays the full total; Pay Later leaves it due at the counter. The
  class deposit is an authorization hold, never charged. Confirmation codes
  are one letter and 9 digits.
- **Manage**: list and find reservations (confirmation code and last name),
  preview and apply a cancellation (Pay Later free; Pay Now free within 24
  hours of booking, then $100 more than 24 hours before pickup and $200 within
  24 hours, capped at the prepaid amount), preview and apply a modification
  under the same code.
- **Account**: Roadmere Rewards points balance and ledger (earned, adjusted,
  clawed back), saved driver profiles, preferences and past rentals.

- **Events** from Infra: `roadmere.vehicle.swapped` (upgrade keeps the
  total; downgrade lowers it by the class difference), `roadmere.location.closed`
  (no cars inside the window; flagged reservations cancel or move without
  paying more) and `roadmere.rate.changed` (new quotes use the new rate;
  existing reservations keep theirs). Refused events change no business
  state and keep their reason in `event_records`.
- **Web pages** (`gui/`) on the shared PALE Web Host, reading and writing only
  through the `roadmere.*` MCP tools, so the pages and an agent see one
  state: search (`#/`), results by car class with Pay Now and Pay Later
  (`#/results`), the itemized quote with extras and additional drivers
  (`#/quote`), checkout (`#/checkout`), confirmation, My Reservations with
  lookup by confirmation number and last name (`#/manage`), modify with a
  preview (`#/manage/modify`), cancel with a preview (`#/manage/cancel`) and
  the Roadmere Rewards account (`#/account`). See `gui/README.md`. Car and
  hero photographs come from Wikimedia Commons through
  `scripts/collect-photos.cjs` and `scripts/build-photos.cjs` (see
  `assets/README.md`); none is bundled yet, so the pages say "Photo not
  included" where a photograph would be. Only the logo and icon are
  self-made.

The precise rules, including what an upgrade and a downgrade are, are in
`SPEC.md`.

## Data

One dataset, `dataset/`:

| File | Content | Provenance |
| --- | --- | --- |
| `snapshot.json` | 242 class-day rows at WAS-UNION, pickup dates Dec 9 to 30, 2026, 11 classes, 482 Pay Now and Pay Later 3-day totals | Real, collected Dec 2 to 3, 2026; per-record source page, dates and method |
| `history.json` (built, not committed) | Pickup dates 2025-01-01 to 2026-11-30: 699 dates, 7,689 class-day rows | Synthetic, `roadmere-history` 1.0.0, seed `roadmere-history-2025`; SHA-256 in `history.sha256` |
| `locations.json`, `classes.json`, `extras.json` | The location, the car classes (with rank) and the extras price list | Location and classes real; extras prices modeled |

Each derived date takes the class set of a drawn real pickup date of the same
weekday and the rate ladder of all classes jointly from one drawn real date,
so every rate is a real rate step. Pickup dates Dec 1 to 8 and Dec 31, 2026
have no rates. Details, parameters, the brand mapping and the notes for task
authors are in `contribution/dataset.json`.

Photographs: see `assets/README.md`.

## Seeds

| File | User |
| --- | --- |
| `fixtures/seed-frequent.json` | `roadmere-frequent`: 20 completed Friday to Monday rentals, nearly always ICAR on Pay Later with LDW declined (default seed) |
| `fixtures/seed-household.json` | `roadmere-household`: a 23-year-old additional driver on the saved profile, 4 rentals with young driver fees |
| `fixtures/seed-occasional.json` | `roadmere-occasional`: 3 Pay Now rentals, one cancelled with the $100 fee |
| `fixtures/minimal.json` | Smoke account with no reservations |

Seeds are built by replaying each user's history through the App's own
operations (`npm run seeds`), and each stays under the 2 MiB `env.load_seed`
cap. The seed time is 2026-12-01 09:00 Eastern time (`fixtures/clock.json`).

## Tools

| Tool | Purpose |
| --- | --- |
| `roadmere.catalog.get` | Location, classes, extras, data coverage and rate policies |
| `roadmere.cars.search` | Per-class Pay Now and Pay Later totals for a window |
| `roadmere.cars.quote` | Itemized quote for one class, rate type and extras |
| `roadmere.account.get` | Points, ledger, driver profiles, preferences, past rentals |
| `roadmere.reservations.create` | Book Pay Now or Pay Later |
| `roadmere.reservations.list` | All reservations |
| `roadmere.reservations.find` | Find by confirmation code and last name |
| `roadmere.reservations.cancel_preview` | Exact fee and refund before cancelling |
| `roadmere.reservations.cancel` | Cancel with the previewed outcome |
| `roadmere.reservations.modify_preview` | New breakdown and difference before a change |
| `roadmere.reservations.modify` | Change times, return location or class |

Inputs and outputs are in `tools.json`, generated with the schemas by
`npm run contracts`.

## Commands

Run in this directory unless noted:

- `npm run history`: build `dataset/history.json` and check its hash.
- `npm test`: build the history, then the business tests.
- `npm run example`: the history task on the frequent renter.
- `npm run seeds:check`, `npm run contracts:check`: generated files are current.
- `npm run coverage` (`coverage:check`): the monthly coverage report by
  source, `evidence/coverage.json`.
- `npm run test:browser`: the web pages in a real browser (needs Playwright
  and the repository checkout).
- From the repository root: `npm run app:verify -- --app apps/roadmere`, and
  `node runtime/web/server.cjs --app roadmere --registry apps/roadmere/registry.json`
  to open the web pages.

## Not in this version

- Layout scores: the reference site does not resolve from the build
  environment, so its robots.txt and terms are unread, no reference page was
  opened and no score is claimed (`evidence/layout/README.md`).
- Photographs: the photo scripts are ready but were not run here, because
  Wikimedia Commons refused this environment (HTTP 429); the owner runs them
  on another machine (`assets/README.md`).

## License

Code, generated data and App-written text are MIT (`LICENSE`). Data terms are
in `contribution/dataset.json`. Hertz is a trademark of Hertz System, Inc.,
named only to identify the reference site.
