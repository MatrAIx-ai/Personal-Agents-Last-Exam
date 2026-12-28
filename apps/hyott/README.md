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
| Past stays 2025-01-01 to 2026-11-30 | generated (`hyott-history` 1.0.0), each priced from a named real record | `reservations[].provenance` in the seeds |

Generated data never creates an unavailable, sold-out or points-unavailable state. Real ones are kept exactly as
recorded, including Little Rock, AR, where every sampled search returned zero properties: a search there returns
no results with that reason.

Brand names are mapped to fictional tiers (Park Hyatt to Hyott Crown, Hyatt Regency to Hyott Regency, and so on);
the full table is in `contribution/dataset.json` (`transformations`). The loyalty program is Hyott Rewards and
member numbers start with `hyott-`.

## Dataset size

8,558 property-night records over 790 properties in 80 cities (one zero-supply city), from 1,521 crawl files.
On disk: `rates.json` about 8.8 MB, `hotels.json` about 0.35 MB, `sources.json` about 0.7 MB, `rules.json` 3 KB.
There is no database file in the package; the JSON files are the single source of truth for the tools.

## Rebuild

```sh
node scripts/import-crawl.cjs --crawl <path to the crawl directory>          # rewrite dataset/*.json
node scripts/import-crawl.cjs --crawl <path to the crawl directory> --check  # byte-identical check
node scripts/build-contracts.cjs [--check]   # tools.json, schemas, fixtures, seeds, contribution files, FUNCTIONS.md
```

The importer is a Node port of the earlier importer (legacy parsers for the first 280 files) plus a generic line
parser for the other 1,241 files. Every imported figure is checked to occur in its source line.

## Tools

See `FUNCTIONS.md` (generated). All 11 proposal tools are implemented: search, catalog, quote, account, and
reservations list, find, create, cancel and modify (previews equal the applied outcome at the same time and
state). Booking and cancellation rules are in `src/booking.cjs`.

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
