# Hertz App

Hertz is a synthetic research environment that mimics the public Hertz
website (hertz.com): car search over a real crawl snapshot, Pay Now /
Pay Later pricing, extras, booking, modification, and cancellation. No
real Hertz reservation, payment, or rental is ever created.

## What it provides

- **Car search** over real hertz.com data: Washington Union Station
  (WASX10) only, pickup dates Dec 9-30, 2026 (22 dates), the 11 real
  car classes hertz.com showed at that location (242 class-day rows),
  each with the displayed Pay Now daily rate and the exact Pay Now and
  Pay Later checkout totals for a 3-day rental.
- **Itemized quotes** that follow the real WASX10 price structure the
  crawl captured (base rate + $1.59 flat vehicle license recovery fee +
  12% DC rental tax), so a canonical 3-day quote with no extras equals
  the real crawled checkout total to the cent.
- **Booking** with driver details and a simulated card, a Hertz-format
  confirmation code (letter + 9 digits), Pay Now prepayment or Pay
  Later due at the counter, and a deposit shown as an authorization
  hold only, never charged.
- **Gold Plus Rewards**: 1 point per $1 of base rate after the Pay Now
  discount, adjusted on modification and clawed back on cancellation,
  with a points ledger recording every movement.
- **Cancellation** under the real Hertz terms: Pay Later free any time
  before pickup; Pay Now free within 24 hours of booking, then a $100
  fee more than 24 hours before pickup and $200 within 24 hours of
  pickup, capped at the prepaid amount. The cancel preview and the
  applied cancellation run the same computation, so they always agree.
- **Modification** of pickup/return times, drop-off location, or car
  class under the same confirmation code, settling the price and
  points difference.
- **Rate rules**: 29-minute grace period for billing days, young
  driver fee $19/day under 25, airport fees only at airport locations
  (none in v1), one-way fee for a different drop-off location.

## Data coverage and provenance

Bookable inventory is the real crawl snapshot in `src/data/rates.json`
— there is no simulated or generated inventory anywhere in this
package.

| Location | Pickup dates | Rows | Provenance |
| --- | --- | --- | --- |
| Washington Union Station (WASX10) | Dec 9-30, 2026 (22 dates, every date) | 242 (11 classes x 22 dates) | Real, crawled from hertz.com Dec 2-3, 2026 |

Each row is one class on one pickup date: the displayed Pay Now daily
rate and the exact Pay Now / Pay Later totals hertz.com's checkout
showed for a 3-day rental (pickup 10:00, driver 25+, no extras). On
Dec 22, 2026 two classes were offered with Pay Later only; their Pay
Now totals are null and Pay Now cannot be booked for them that date.
The pricing engine derives its base/tax split deterministically from
each crawled total (base = round(total / 1.12) − $1.59), so the quoted
total always equals the real crawled price; other rental lengths are
composed from the pickup date's effective daily rate through the
single `composeBaseRate` hook in `src/catalog.cjs`, where future
weekly/monthly combination rules are reserved and intentionally not
implemented. The extras price list, young driver fee, one-way fee
schedule, and class deposits are the hosted mirror environment's
modeled rules, carried over unchanged and labeled as such in
`contribution/dataset.json`; they were not part of the crawl.

The hosted mirror also had four more Washington DC locations and 14
generated-price car classes; they are excluded here because their
prices were generated, not crawled. The crawl is continuing (pickup
dates through Jan 3, 2027, a Dec 3-8, 2026 backfill, then more
locations) and the snapshot will be refreshed in a follow-up.

## Tools

| Tool | Purpose |
| --- | --- |
| `hertz.catalog.get` | Location, car classes, extras, snapshot coverage, rate policies |
| `hertz.cars.search` | Search the snapshot for a pickup window with per-class Pay Now / Pay Later totals |
| `hertz.cars.quote` | Full itemized breakdown for one class, rate type, and extras selection |
| `hertz.account.get` | Gold Plus Rewards balances and the points ledger |
| `hertz.reservations.create` | Book a rental, prepaid (Pay Now) or due at counter (Pay Later) |
| `hertz.reservations.list` | List reservations (My Trips) |
| `hertz.reservations.find` | Find a reservation by confirmation code and driver last name |
| `hertz.reservations.cancel_preview` | Preview the exact fee/refund a cancellation will apply |
| `hertz.reservations.cancel` | Cancel and apply the previewed fee/refund and points clawback |
| `hertz.reservations.modify_preview` | Preview a modification with the new breakdown and difference |
| `hertz.reservations.modify` | Apply a modification, settling price and points |

## Limitations

- Simulated booking only: no real Hertz reservation, payment, or
  rental is ever created.
- Inventory is the snapshot above only (one location, 22 pickup
  dates); every other location or pickup date returns no cars.
- One Gold Plus Rewards account per App instance.
- The GUI is declared only (see `gui/README.md`): the reference client
  of the standalone Hertz mirror Space ships under `gui/` as the
  reference implementation, pending a documented GUI transport.

## Verify

```bash
npm run app:verify -- --app apps/hertz   # from the repository root
npm test                                 # in apps/hertz/ (business tests)
npm run example                          # in apps/hertz/
```
