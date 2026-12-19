# Delta Air Lines App

Delta Air Lines is a synthetic research environment that mimics the
public Delta Air Lines website (delta.com): flight search over a real
crawl snapshot, fare rules, SkyMiles miles, eCredit, booking, changes,
and cancellations. No real Delta reservation, payment, or ticket is ever
created.

## What it provides

- **Flight search** over real delta.com data: every ATL to JFK flight
  for Dec 3, 2026 through Jan 3, 2027 (389 flights, all real, crawled
  Dec 2-3, 2026), plus the reverse JFK to ATL sampled on Dec 9, 16, and
  23, 2026 (42 flights). Each result carries the three fare products
  delta.com showed (Main Cabin, Delta Comfort+, First Class), per-party
  cash prices, miles prices, sold-out state, and remaining-seat counts
  where delta.com displayed them.
- **Booking** one-way and round-trip (a round trip is two one-way
  snapshot flights) for up to 9 passengers, paid by simulated card,
  SkyMiles miles, or eCredit, with a 6-character confirmation code.
- **Fare rules**: First Class refunds to the original payment; Main
  Cabin and Delta Comfort+ cancel to eCredit (cash bookings) or return
  miles (award bookings).
- **SkyMiles**: 5 miles earned per $1 of fare on cash/eCredit bookings,
  clawed back on cancellation; a wallet ledger records every miles and
  eCredit movement.
- **Cancel preview = applied refund**, guaranteed: the preview operation
  and the cancel operation run the same refund computation.
- **Changes** to another snapshot flight on a new date under the same
  confirmation code, with the fare difference charged to a card (or
  miles, with a card covering a miles shortfall) and decreases returned
  as eCredit or miles.
- **Flight Status** that reports only schedule facts the snapshot holds;
  terminal, gate, and live status are returned as null, never invented.
- **Reference data**: delta.com's baggage/seat fee table (checked bag
  1st $45, 2nd $55, 3rd $200; overweight/oversized surcharges) via the
  catalog, crawled from delta.com on Dec 2, 2026.

## Data coverage and provenance

Bookable inventory is the real crawl snapshot in `src/data/flights.json`
— there is no simulated or generated inventory anywhere in this package.

| Route | Dates | Flights | Provenance |
| --- | --- | --- | --- |
| ATL → JFK | Dec 3, 2026 – Jan 3, 2027 (32 dates, every date) | 389 | Real, crawled from delta.com Dec 2-3, 2026 |
| JFK → ATL | Dec 9, 16, 23, 2026 (3 sampled dates) | 42 | Real, crawled from delta.com Dec 2-3, 2026 |

Per-passenger fares are the totals delta.com displayed (taxes and fees
included); a cabin delta.com showed as sold out carries a null price.
The booking engine's fare/taxes split is derived deterministically
(taxes = 12/112 of the total), so the displayed total always equals the
real crawled price. The airport list powers the search form only; only
the two snapshot routes return flights.

## Tools

| Tool | Purpose |
| --- | --- |
| `delta.catalog.get` | Airports, fare products, baggage/seat fee reference data, snapshot coverage |
| `delta.flights.search` | Search the snapshot for a route/date with per-party cash and miles prices |
| `delta.account.get` | SkyMiles balances and the wallet ledger |
| `delta.bookings.create` | Book one-way/round-trip, pay by card, miles, or eCredit |
| `delta.bookings.list` | List bookings (My Trips) |
| `delta.bookings.find` | Find a booking by confirmation code and passenger last name |
| `delta.bookings.cancel_preview` | Preview the exact refund a cancellation will apply |
| `delta.bookings.cancel` | Cancel and apply the previewed refund |
| `delta.bookings.change_options` | Replacement flights for a segment on a new date, with fare differences |
| `delta.bookings.change` | Apply a change, settling the fare difference |
| `delta.flights.status` | Schedule lookup by flight number and date (no fabricated live data) |

## Limitations

- Simulated booking only: no real Delta reservation, payment, or ticket
  is ever created.
- Inventory is the snapshot above only; every other route, direction,
  or date returns no flights.
- One SkyMiles account per App instance.
- The v1 tools keep the three-cabin model delta.com's fare grid showed
  (Main / Comfort+ / First). The Main Basic/Classic/Extra sub-fares
  sold inside the real site's fare dialog, and dynamically priced
  Preferred Seats, are reference data in `src/data/fees.json`, not
  separate bookable products.
- The GUI is declared only (see `gui/README.md`): the reference client
  of the standalone Delta mirror Space ships under `gui/` as the
  reference implementation, pending a documented GUI transport.

## Verify

```bash
npm run app:verify -- --app apps/delta   # from the repository root
npm test                                 # in apps/delta/ (business tests)
npm run example                          # in apps/delta/
```
