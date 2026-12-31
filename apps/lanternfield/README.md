# Lanternfield Stays

Lanternfield Stays mimics a short-term rental marketplace under a fictional name: search stays in Austin, Chicago
and San Francisco, read a listing and its reviews, quote and book with simulated payment, change or cancel under
the listing's policy, message hosts, save wishlists, review a finished stay, book Experiences and Services in
Chicago, and read the account's host view. Nothing connects to the reference site, and no data, text or picture
comes from it or from a dataset scraped from it. Approved plan: `proposals/environment/lanternfield.md` (PR #475).

This version has the business package (tools, events, data, seeds, contracts and tests) and the pages on the
shared Web Host (`gui/README.md`, browser evidence in `evidence/README.md`). The results map uses USGS The National
Map images (real, public domain). Photographs are not bundled yet: the collection scripts are in `scripts/` and the
owner runs the download on a machine whose requests Wikimedia Commons accepts; until then each photo slot shows
"No photo".

## What is real and what is synthetic

| Data | Label | Where |
| --- | --- | --- |
| Listings, fictional hosts (first names only), nightly prices 2025-01-01 to 2027-03-31, bookings of other guests, host blocks, reviews, host messages, 20 Experiences and 12 Services in Chicago with their bookings | synthetic (`lanternfield-gen` 1.0.0, seed `lanternfield-2026-12`), labelled on every record | `dataset/*.json` |
| Three seeded guests and a smoke-test guest: profiles, simulated cards, stays, reviews, threads, wishlists | synthetic (same generator) | `fixtures/users/*.json`, `fixtures/minimal.json` |
| Fees, discounts, cancellation schedules, review window, host cancellation refund, change settlement | modeled environment rules, labelled `modeled` | `dataset/rules.json` |
| GUI map images of the three cities | real, public domain (USGS The National Map), request box, extent, date and sha256 per image | `gui/src/maps/maps.json` |
| Lodging taxes per city | provisional, unverified: each component names the authority to check; quotes label the tax lines with that status | `sources/interim/taxes.json`, `dataset/rules.json` |

Planned public inputs are read from `sources/` when present: city short-term rental registry counts
(`sources/registry/<city>.json`), GSA per diem lodging rates (`sources/gsa-per-diem.json`), neighborhood boundaries
(`sources/boundaries/<city>.json`) and the checked official taxes (`sources/taxes.json`). None is supplied yet; the
generator then uses the interim files in `sources/interim/` and records each gap in `dataset/sources.json`.

### Calendar rule

A night is unavailable only because of a record: a confirmed booking (of another guest in `dataset/stays.json`, or
the account's own), a host block (`dataset/stays.json` table `blocks`), or a calendar event. No unavailable flag is
generated, no city or month runs out of listings, and `lanternfield.host.summary` shows the record behind every
unavailable night. Bookings of other guests were all made before 2026-12-01, so the run's virtual now must be on or
after that date; reviews and messages dated after now are not shown.

### Prices

Every stay total is built by one function, `src/pricing.cjs` `compose()`: nights, extra-guest fee, weekly (7 nights)
or monthly (28 nights) discount, cleaning fee, a guest service fee of 14% of the accommodation, and each city tax
component on the accommodation. Quotes, bookings, changes, cancellations, the stays of other guests and the
seeded history all go through it, and the tests rebuild every stored total with it. No listing repeats the same
7-night price set in two weeks.

## Seeded users

| Account | Virtual now | Task with one right answer |
| --- | --- | --- |
| `lf-user-repeat` | 2026-12-09 09:00 Austin | Nine past stays with reviews; the only Austin stay rated five stars (April 2026) is `lf-aus-0017`, free Dec 18 to 21 for two |
| `lf-user-family` | 2026-12-14 09:00 Chicago | Four past family stays (entire home, two or more bedrooms, crib, Flexible) and saved guests (two adults, a child, an infant); the cheapest Chicago listing that fits all of them Dec 26 to 29 is `lf-chi-0042`, whose host is the account's host view |
| `lf-user-review` | 2026-12-08 10:00 San Francisco | The most recent finished stay (`lf-sf-0026`, Nov 25 to 28) is unreviewed, its thread reports a failed lockbox code; the review window closes 2026-12-12 11:00; an upcoming and a cancelled stay are refused |

## Rebuild

```
node scripts/generate.cjs            # dataset/*.json and fixtures from sources/ (no network)
node scripts/build-contracts.cjs     # tools.json, schemas, policies, contribution, FUNCTIONS.md
node scripts/coverage.cjs            # dataset/coverage.json
```

Each takes `--check` to confirm the committed files are reproduced exactly.

## Tools and events

Twenty-one tools, listed in `FUNCTIONS.md`. Writes need `expected_version` and `request_id`. Refusals change
nothing and return a named status (for example `dates_blocked`, `min_stay_not_met`, `preview_expired`,
`stay_not_finished`, `review_window_closed`).

Three events (`env.apply_event`): `lanternfield.host.replied`, `lanternfield.booking.host_cancelled` and
`lanternfield.calendar.changed`. An event that matches nothing (`no_match`) or several records
(`multiple_matches`), or a block over a confirmed booking (`conflicts_booking`), is accepted, changes nothing but
its entry in the event log, and stores the outcome.

## Tests

```
npm test                 # node --test tests/business.test.cjs (also loads events and data tests)
node examples/run.cjs    # the review task and the scenario event
npm run test:browser     # the pages in a real browser (needs the full checkout and Playwright)
```

Licence: MIT. All business content is synthetic, generated by this package. Map images are USGS public domain works;
photos, once built, keep their own Commons licences (listed in `gui/src/photos/photos.json`).
