# Roadmere Car Rental: business rules

This file states the rules the App applies. Rules marked *modeled* are
environment rules, not crawled from the reference site; they are also labelled
in `contribution/dataset.json`.

## Rates and quotes

- One location: Washington DC Union Station (`WAS-UNION`). Rates exist for
  pickup dates 2025-01-01 to 2026-11-30 (derived) and Dec 9 to 30, 2026 (real).
  Every other date returns no cars.
- A rental total is (base rate + $1.59 vehicle license fee) plus 12% tax. The
  3-day base comes from the crawled total (`round(total / 1.12) - 159`); a
  3-day rental with no extras or fees quotes the crawled total exactly. Other
  lengths use the effective daily rate times the billing days.
- Billing days: `ceil((minutes - 29) / 1440)`, at least 1 (29-minute grace).
- Pay Now discount: the Pay Later base minus the Pay Now base. Where Pay Now
  was not offered, only Pay Later can be quoted or booked.
- *Modeled*: extras per day (LDW $28, LIS $16, Additional Driver $15 per
  additional driver, Child Safety Seat $14, GPS Navigation $17); young driver
  fee $19 per day for each driver under 25 (renter or additional driver);
  minimum age 20; deposits $200 ($500 for FRAR and FRDR), an authorization hold
  that is never charged.
- Points: 1 Roadmere Rewards point per $1 of base rate after the Pay Now
  discount (rounded down), earned at booking, adjusted on modification and
  clawed back on cancellation.

## Cancellation

- Pay Later: free; nothing was prepaid.
- Pay Now (real terms): free within 24 hours of booking; after that $100 when
  cancelled more than 24 hours before pickup and $200 within 24 hours of
  pickup, capped at the prepaid amount. The refund is the prepaid amount less
  the fee. The preview always equals the applied outcome.

## Upgrade and downgrade (vehicle swap, *modeled*)

The `roadmere.vehicle.swapped` event moves one reservation from its booked
class (`from_class`) to another class (`to_class`).

- Class rank, lowest to highest, is the order of the classes in the crawled
  results list at WAS-UNION (the `rank` field of `dataset/classes.json`):
  EXAR 1, ICAR 2, SCAR 3, FCAR 4, IFAR 5, IFDR 6, SFAR 7, SPAR 8, FRAR 9,
  FRDR 10, MVAR 11.
- **Upgrade**: `to_class` ranks higher than `from_class`. The customer pays
  the quoted total unchanged: total, prepaid amount, amount due at the counter
  and points stay as booked.
- **Downgrade**: `to_class` ranks lower. The total is lowered by the class
  difference: the quote of `from_class` minus the quote of `to_class` for the
  same window, rate type, extras and drivers, at the rates in effect when the
  swap arrives (zero when `to_class` quotes the same or more). On Pay Now the
  difference is refunded to the card; on Pay Later the amount due at the
  counter is lower by it. Points follow the lowered base rate.
- A swap to the same class is refused.
