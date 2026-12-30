# Hyott

Hyott mimics hyatt.com under a fictional name. It is a hotel chain's direct-booking site for personal-agent
tasks: search a city for a night, compare cash rate plans, the Free Night Award points price and Points + Cash,
read fees and cancellation terms, and use the member's own stay history. Nothing connects to the reference
site; booking and payment are simulated. Approved plan: `proposals/environment/hyott.md` (PR #651).

## What is real and what is generated

| Data | Label | Where |
| --- | --- | --- |
| Rates, points prices, Points + Cash, fees, availability, zero-result searches for 80 US cities and 33 one-night stay dates (2026-12-09 to 2027-03-31), crawled 2026-12-04 to 2026-12-15 | real, per record: source file, line numbers, parser, crawl date | `dataset/rates.json`, `dataset/hotels.json`, `dataset/sources.json` |
| Program rules (earning, tiers, award chart, Points + Cash), terms effective 2026-12-02 | real, brand names mapped | `dataset/rules.json` |
| Hyott Rewards accounts, guest profiles, preferences, cards, opening balances | generated (`hyott-seed-users`, seed `hyott-seed-2026-12`) | `fixtures/users/*.json`, `fixtures/minimal.json` |
| Nightly history 2025-01-01 to 2026-11-30 (Member Rate, Standard Rate, points, Points + Cash) | filled (`hyott-history` 2.0.0, seed `hyott-history-2026-12`): each night carries one real figure of the same property, only the night is generated | `dataset/history.json`, `hyott.catalog.get` section `history` |
| Past stays 2025-01-01 to 2026-11-30 | generated, each priced from the filled history and naming the real record its figure came from | `reservations[].provenance` in the seeds |

Generated data never creates an unavailable, sold-out or points-unavailable state. Real ones are kept exactly as
recorded, including Little Rock, AR, where every sampled search returned zero properties: a search there returns
no results with that reason.

### Rates, notes, rooms and fees

Only a real rate plan followed by its own price on the property's own source line is bookable ("Member Rate
$188"). Everything else the crawl wrote next to the rates (savings annotations such as "Save $21", authorization
notices, parking prices, Points + Cash fragments, list figures, room-matrix remarks) is kept in `records[].notes`
with its source line and `bookable: false`; quotes show these as recorded notes. A ladder whose lowest plan is under
70% of the same record's list or Member Rate figure (60% for named discount plans such as Book Now and Save) is
treated as a misread and kept as notes only. A room name is shown only when it reads as a room; otherwise quotes
say "Standard room". A fee is kept only where the line states the fee kind with its own amount next to it, never
across a "no ... fee"; where the line says the shown rate "Includes fees", the fee is not added again. Prepaid,
Advance Purchase, Book Now and Save, Members Save More and Non-Refundable plans are non-refundable unless the
plan's own remark says otherwise. A quote without a city uses the record of that property-night that has a cash
rate. `tests/import-audit.test.cjs` checks all of this against the shipped source lines.

### Filled nightly history

`dataset/history.json` fills every night from 2025-01-01 to 2026-11-30 for each property with real figures. For a
night, the generator takes the real figures of the same property and series from records of the same weekday class
(Sunday to Thursday nights from Wednesday records, Friday and Saturday nights from Saturday records) and the
nearest calendar month, and picks one with a seeded PRNG. No factor, rounding or interpolation is applied, and no
sold-out or unavailable state is ever written; a night without a real figure stays a gap. It regenerates
byte-identical (`node scripts/build-contracts.cjs --check`). Real and filled counts per month are in
`dataset/coverage.json` and `evidence/README.md`.

### Award chart before 2026-05-20

The materials record only the five-level award chart captured in December 2026. The earlier chart, in force before
2026-05-20, is not in the materials, so generated award stays before 2026-05-20 are priced on the later chart; each
such stay says so in its provenance, and `contribution/dataset.json` states it under `transformations`.

### Elite tier by date

The generated business traveler (Marcus Bell) earns Silver the day after his 10th qualifying night of 2025
(2025-09-11). Stays before that earn base points only; the ledger notes say which stays include the Silver bonus.

### Run clock and December 2026

The real stay dates run from 2026-12-09 to 2027-03-31. The default run clock (`fixtures/clock.json`,
2027-01-07 09:00 Central) puts the December nights in the past, so a search for them is refused as a past date. A
run whose clock starts on or before a December stay date (for example 2026-12-01) can search and book those nights;
the seeds validate at that clock too (`tests/history.test.cjs`).

Brand names are mapped to fictional tiers (Park Hyatt to Hyott Crown, Hyatt Regency to Hyott Regency, and so on);
the full table is in `contribution/dataset.json` (`transformations`). The loyalty program is Hyott Rewards and
member numbers start with `hyott-`.

## Dataset size

8,562 property-night records over 790 properties in 80 cities (one zero-supply city), from 1,521 crawl files.
On disk: `rates.json` about 9.9 MB, `history.json` about 3.2 MB, `hotels.json` about 0.35 MB, `sources.json`
about 0.7 MB, `source-lines.json.gz` about 0.7 MB (3.9 MB unpacked), `rules.json` 3 KB.
There is no database file in the package; the JSON files are the single source of truth for the tools.

## Rebuild

```sh
node scripts/import-crawl.cjs --crawl <path to the crawl directory>          # rewrite dataset/*.json
node scripts/import-crawl.cjs --crawl <path to the crawl directory> --check  # byte-identical check
node scripts/build-contracts.cjs [--check]   # tools.json, schemas, fixtures, seeds, contribution files, FUNCTIONS.md
```

The importer is a Node port of the earlier importer (legacy parsers for the first 280 files) plus a generic line
parser for the other 1,241 files, followed by a strict pass (`scripts/importer/strict.cjs`) that decides what is
bookable, what is a note, which room names and fees are kept. Every imported figure is checked to occur in its
source line.

The raw crawl (about 9.5 MB, 1,521 markdown files) is not in the package. `dataset/source-lines.json.gz` holds every
crawl line a record cites (8,546 lines, verbatim, keyed by file and line number), so the audit tests re-read the
stored figures without the crawl. To rerun `import --check`, place the crawl directory from the materials (the
`crawl/` folder with `<city>-<date>.md` files and `world-of-hyatt-rules.md`) anywhere and pass its path; the
check compares a fresh import with `dataset/*.json` byte for byte, including `source-lines.json.gz` after unpacking.
`dataset/sources.json` lists the SHA-256 of every crawl file so a copy can be verified first.

## Tools

See `FUNCTIONS.md` (generated). All 11 proposal tools are implemented: search, catalog, quote, account, and
reservations list, find, create, cancel and modify (previews equal the applied outcome at the same time and
state). Booking and cancellation rules are in `src/booking.cjs`.

### One run, one account

One run holds exactly one Hyott Rewards account: the seed loaded into the run (`fixtures/users/hyott-u01.json`
by default, or `hyott-u02.json`, `hyott-u03.json`, `fixtures/minimal.json`). Every tool and every web page acts on
that account; there is no sign-in switch and no way to read another member's data from a run. To work with a
second member, start a second run with that member's seed. Reservations found by confirmation number and last
name are this account's own reservations only.

### Stays end at check-out

A booked stay stays "upcoming" until the run clock passes 12:00 on its check-out date. From then on it is
completed: it can no longer be cancelled or changed, and its earned points (with the tier bonus valid at booking)
post to the ledger at that check-out time. Reads show this as soon as the clock has moved (the Infra caller moves
it with `env.advance_time`, which runs no App code); the next write or event stores it, with the same entries.

### Changes

Change reservation takes a new night, length, room (from the room types recorded for that night) and rate plan,
and always shows a preview first. Confirm sends exactly the previewed values; any change to the form removes the
preview, so a change is never saved at a price that was not shown.

## Events

`hyott.rate.changed`, `hyott.property.closed` and `hyott.award.category_changed` (`src/events.cjs`) write a
run overlay labelled `scenario`; `dataset/*.json` never changes. A rate event applies only to a night recorded
as bookable with that figure, so no event can create supply. A closure flags upcoming reservations, which may
cancel in full or move to another property in the same city at the booked total. A category change reprices
points for later nights on the captured award chart at the same award level. Existing reservations keep their
booked totals.

## Web pages

`node runtime/web/server.cjs --app hyott --registry apps/hyott/registry.json --run web-demo` (from the repository
root) serves the Hyott pages on the shared Web Host: search, results, property rates, checkout, confirmation,
manage (find, change with preview, cancel with preview), My Account and Hyott Rewards. Every value comes from a
Hyott MCP read and every change is a Hyott MCP write; the pages hold no copy of the data. Routes and files:
`gui/README.md`.

No hotel photographs are included. None of the images in the materials is a photograph licensed for
redistribution (the earlier mirror's crawled hotel photos are not), so every image slot reads "Photo not
included". The logo (`gui/src/logo.svg`) is the App's own. To add photos: openly licensed photographs (for
example Wikimedia Commons, CC BY or CC BY-SA, or public domain) per property or per tier and room type, each
listed in `contribution/assets.catalog.json` with source URL, author, license and retrieval date.

## Coverage

`node scripts/coverage.cjs [--check]` writes `dataset/coverage.json`: real records by month and by status,
record level, points state and city or fallback list; generated accounts, reservations (by month and payment)
and ledger entries (by month and kind); and the gaps by name. Summary in `evidence/README.md`.

## Mail

None: the approved proposal defers the reservation-confirmation link to Mail.

## Tests

```sh
node --test apps/hyott/tests/*.test.cjs
node apps/hyott/tests/browser.test.cjs      # Playwright; screenshots and report to .artifacts/web/hyott/
node apps/hyott/examples/run.cjs
npm run app:verify -- --app apps/hyott
```
