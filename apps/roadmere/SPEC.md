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
- Additional drivers follow the plan's household user (a saved profile with a
  23-year-old additional driver whose rentals show young driver fees) and go no
  further: a reservation may name additional drivers with their age (up to 3,
  the Additional Driver maximum); each adds one Additional Driver line, and the
  young driver fee applies to each driver under 25. No other driver rules
  (spouse waivers, license checks, driver changes after booking) are modeled.
- Points: 1 Roadmere Rewards point per $1 of base rate after the Pay Now
  discount (rounded down), earned at booking, adjusted on modification and
  clawed back on cancellation.

## Modification

- Pickup and return times, the return location and the car class can change
  under the same confirmation code; the reservation is priced again at the
  rates in effect now. There is no change fee.
- Pay Now: a higher total is charged to the card and a lower one refunded to
  it, so the prepaid amount always equals the total. Pay Later: only the
  amount due at the counter changes. Points follow the new base rate.
- Refused, with nothing changed: no change, a pickup in the past, a rental
  already started, a cancelled reservation, no rate, Pay Now not offered, or a
  pickup or return inside a location closure. The preview always equals the
  applied outcome.

## Cancellation

- Pay Later: free; nothing was prepaid.
- Pay Now (real terms): free within 24 hours of booking; after that $100 when
  cancelled more than 24 hours before pickup and $200 within 24 hours of
  pickup, capped at the prepaid amount. The refund is the prepaid amount less
  the fee. The preview always equals the applied outcome.

## Upgrade and downgrade (vehicle swap, *modeled*)

The `roadmere.vehicle.swapped` event moves one reservation from its booked
class (`from_class`) to another class (`to_class`).

- Class rank, lowest to highest, is this App's own rule (the `rank` field of
  `dataset/classes.json`): EXAR 1, ICAR 2, SCAR 3, FCAR 4, IFAR 5, IFDR 6,
  SFAR 7, SPAR 8, FRAR 9, FRDR 10, MVAR 11, roughly smallest car to largest.
  It is not the order of the reference site's results list, which was sorted
  differently (the Dec 9, 2026 capture starts with Midsize SUV 2WD, Medium
  Sedan, Standard Pickup, Midsize SUV AWD).
- **Upgrade**: `to_class` ranks higher than the car the reservation holds
  now. The customer pays
  the quoted total unchanged: total, prepaid amount, amount due at the counter
  and points stay as booked.
- **Downgrade**: `to_class` ranks lower than the car the reservation holds
  now. The total is lowered by the class difference, measured from the class
  the reservation was priced on (`priced_class_code`, the booked class unless
  an earlier downgrade repriced it): the quote of the priced class minus the
  quote of `to_class` for the same window, rate type, extras and drivers, at the rates in effect when the
  swap arrives (zero when `to_class` quotes the same or more). On Pay Now the
  difference is refunded to the card; on Pay Later the amount due at the
  counter is lower by it. Points follow the lowered base rate. A swap back to
  the priced class after a free upgrade therefore keeps the booked total.
- A swap to the same class is refused.

## Events

All three events are accepted from Infra only. An event older than the last
applied event for the same target (reservation, location, or rate) is
rejected with nothing written, and so is a repeated event id. Every accepted
or refused event leaves one App record in `event_records` with its outcome;
a refused event keeps its refusal code and reason there and changes no
business state.

- `roadmere.vehicle.swapped` names its reservation by `confirmation_code`, or
  by `account_id`, `pickup_date` and `from_class` together (values known
  before the run), among reservations that are not cancelled at `location_id`.
  If both are given they must agree. Refusals: `missing_identifiers`,
  `identifiers_disagree`, `no_match`, `multiple_matches`, `rental_started`
  (already picked up), `same_class`, `no_rate`. On one match the upgrade or
  downgrade rule above applies and the change is recorded on the reservation.
- `roadmere.location.closed` (*modeled*): search returns no cars when the
  pickup or return falls inside `[closed_from, closed_until)`, and quotes,
  bookings and changes into the window are refused (`location_closed`).
  Confirmed reservations not yet picked up whose pickup or return falls
  inside are flagged: they may cancel without the Pay Now fee, and moving the
  same rental outside the window costs no more than its current total. The
  waiver is the price difference of moving the same rental (its priced class,
  the same length, extras and drivers) to the new pickup time, and never more
  than the rise of the new quote; any change of class or length beyond that is
  priced as usual. A lower new quote is settled as usual. The new total, the
  prepaid amount and the price details show one amount. The data hold one
  location, so there is no other location to move to. Refusals:
  `unknown_location`, `empty_window`, `window_ended`.
- `roadmere.rate.changed` (*modeled*): new searches, quotes, bookings and
  modify previews for that pickup date and class use the new Pay Now and Pay
  Later 3-day totals (Pay Now null means Pay Later only). Existing
  reservations keep their quoted totals. Refusals: `no_rate`,
  `pay_now_above_pay_later`, `pickup_date_past`.
