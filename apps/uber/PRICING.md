# Pricing and settlement

The backend owns all calculations. The GUI displays committed quote and receipt fields; it never computes a payable fare. These rules are synthetic test rules, not current Uber pricing or cancellation policy.

## Standard ride: chicago-synthetic-v1

| Component | Rule |
| --- | --- |
| Base fare | 300 USD cents |
| Distance | Round(distance in meters × 150 / 1,000) USD cents |
| Trip time | Round(baseline duration in seconds × 25 / 60) USD cents |
| Minimum adjustment | Max(0, 700 − base − distance − time) USD cents |
| Total | Sum of the four integer-cent line items |

Each visible line rounds independently once to the nearest cent. No binary floating-point dollar amounts are stored. This replaces the initial smoke implementation's combined distance/time rounding; other routes can differ by a cent from that earlier draft. The 2026-12-14 endpoint revision changes the demonstration fare from $12.52 to $12.23 without changing these rates.

Nobu Hotel → National Museum of Mexican Art is 4,967.8 m and 426.1 s: $3.00 base + $7.45 distance + $1.78 time + $0 minimum adjustment = **$12.23**. Passenger travel duration rounds up to 427 seconds for scheduling. Fare calculation uses the original 426.1 seconds. Driver pickup ETA is a separate synthetic 180 seconds and is not a fare component.

The quote contains `fare_breakdown` with a pricing version, line items and total. Quotes expire at 180 virtual seconds, and the expiry instant is excluded. Requesting an expired quote fails. A valid accepted quote fixes the trip fare. On completion the receipt copies the accepted breakdown; it does not reprice using later simulated delays. The seed validator rejects mismatched fare components or settlement amounts.

## Immediate rider cancellation

- Before matching: free.
- Through `matched_at + 120 s`, inclusive: free.
- Later, but before the trip starts: 500 cents.
- Once the trip is in progress or terminal: the pre-trip cancellation action is unavailable.

`uber.rides.cancel_preview` returns the fee and current version. `uber.rides.cancel` requires that observed version and `accepted_fee_cents`. If the state or fee changes while the dialog is open, the action is rejected. The UI asks the rider to reopen the preview and confirm again. It never silently accepts a higher fee.

Cancellation produces a receipt with one cancellation line, including a zero-dollar receipt for a free cancellation. An unavailable request has no receipt and no charge. Trip state, receipt creation and simulated payment outcome commit atomically. Core deduplicates repeated request IDs; a second new cancellation request against a terminal trip fails.

## Configuration and scope

Rates live under `config` in the runtime seed. The two-place smoke seed and 68-place pilot seed use the same rates. Tasks can supply their own configuration and data through Infra. To change the rate model, version the pricing rules and regenerate consistent seed/history; current validators intentionally reject quote/receipt values inconsistent with their configuration.

Four ride products use upfront fares. Taxes, tolls, surge, waiting charges, tips, discounts, payment-provider failures and refunds are not simulated. Add these only with explicit line items, deterministic fixture rules and corresponding acceptance scenarios.

Business tests cover component rounding, minimum fare, every pilot route's positive integer-cent quote, accepted-breakdown preservation, free/paid cancellation boundaries and duplicate-settlement prevention. MCP/browser tests inspect the actual committed receipts and test stale cancellation consent.

## Ride products: rider-products-synthetic-v1

The internal `standard` type is displayed as UberX. Its original total and `chicago-synthetic-v1` breakdown are unchanged. Optional `ride_type` accepts `standard`, `comfort`, `xl`, or `black` in `uber.quotes.create`. Omitting it preserves the original behavior.

| Product | Displayed seats | Total relative to Standard |
| --- | ---: | ---: |
| UberX | 4 | 1.00× |
| Comfort | 4 | 1.30× |
| UberXL | 6 | 1.60× |
| Black | 4 | 2.20× |

For a nonstandard product, round the Standard total times the multiplier to whole cents and add the difference as `ride_option`. Preserve that accepted breakdown unchanged through settlement. This avoids independently rounded component multipliers disagreeing with the listed option price. These are authored simulator multipliers, not observed Uber prices. All products share the existing synthetic supply, ETA and cancellation rules. Seat counts are enforced when passenger_count is supplied. Legacy historical records remain Standard; no observed historical product distribution is claimed.

Reserved rider cancellation uses the [booking policy](BOOKING.md). Driver cancellation before starting is uncharged and creates one zero-dollar receipt. Budget constraints apply to upfront fare; cancellation fees require separate consent.
