# Expedia App

Expedia is a synthetic research environment that mimics the public
Expedia website (expedia.com): hotel search over a real crawl snapshot,
rate policies, OneKeyCash, booking, changes, and cancellations. No real
Expedia reservation, payment, or itinerary is ever created.

## What it provides

- **Hotel search** over real expedia.com data: the five Washington DC
  anchor properties whose full room/rate detail was crawled for every
  check-in date from Dec 3, 2026 through Jan 3, 2027 (1,238 bookable
  room offers, 1,469 rate variants, 139 sold-out room cards), plus the
  top-20 results list exactly as displayed for each check-in date
  (639 entries, reference data).
- **Booking** at the snapshot prices with a simulated card and a
  13-digit itinerary number; stays are composed from the atomic
  per-night crawl rates through the single `composeStay` entry point,
  so the canonical crawl shape (1 night, 1 room, 2 adults) always
  totals exactly what expedia.com displayed.
- **Rate policies as crawled**: non-refundable rates refund nothing;
  free-cancellation rates refund in full until the displayed deadline.
  The engine also supports the partially refundable policy (free until
  7 days before check-in, then a first-night fee) — no crawled v1 rate
  carries it, which the dataset states plainly.
- **Property rules from the crawl are enforced**: recorded minimum
  stays (citizenM Georgetown 5 nights on Dec 8, 2026; HighRoad 2 nights
  on Dec 3, 2026) and HighRoad's 14-night maximum stay.
- **OneKeyCash**: earns 2% of the room rate per booking, is adjusted on
  changes, and is clawed back in proportion to the refund on
  cancellation; the balance is the sum of the ledger. Redemption at
  checkout is a known v1 omission, as in the verified standalone
  mirror.
- **Cancel preview = applied refund**, guaranteed: the preview
  operation and the cancel operation run the same refund computation.
- **Changes** to new dates/room/rate under the same itinerary number,
  with the difference charged to a card or refunded under the original
  rate's policy.
- **Reference data**: the anchors' crawled property policies (check-in
  windows, deposits, late fees) and the Expedia/Vrbo vacation-rental
  fee structure (Host fee folds in cleaning — there is no separate
  cleaning-fee line; service fee and taxes on top), via the catalog.

## Data coverage and provenance

Bookable inventory is the real crawl snapshot in `src/data/offers.json`
— there is no simulated or generated inventory anywhere in this
package. The hosted mirror's eleven generated properties are
deliberately excluded.

| Scope | Dates | Volume | Provenance |
| --- | --- | --- | --- |
| 5 Washington DC anchor properties, full room/rate detail | Check-in Dec 3, 2026 – Jan 3, 2027 (32 dates, every date) | 1,238 priced offers, 1,469 rate variants, 139 sold-out cards | Real, crawled from expedia.com Dec 2–3, 2026 |
| Top-20 results list per check-in date | Same 32 dates | 639 entries | Real, as displayed (reference only, not bookable) |
| Vrbo vacation rentals, fee structure | Check-in Dec 9, 2026 | 285 shown, 8 listed, 3 full breakdowns | Real (reference only, not bookable) |

Searches were 1 night / 1 room / 2 adults. Dec 3–8, 2026 were searched
only 1–6 days before check-in and show last-minute pricing, recorded as
shown. Member Price offers are bookable at the displayed member price
(the environment account is a member). The per-child nightly fee
($25, taxed at DC's 15.95%) is an environment rule from the verified
mirror, composed on top of the crawled prices; it never appears inside
a crawled total. Combination-only pricing (length-of-stay discounts,
multi-night promotions) is not in the atomic data and is not
implemented: `composeStay` in `src/catalog.cjs` is the documented,
reserved composition hook for it.

## Checks

- `npm test` — business tests over the fixtures.
- `npm run example` — catalog → search → book → cancel walkthrough.
- From the repository root: `npm run app:verify -- --app apps/expedia`.
