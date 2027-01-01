# Rider requirements and driver cancellation

App 0.8.0 closes the original proposal's supported rider constraints and driver-cancellation paths. All cities share the rules below. They are authored simulation rules rather than production Uber guarantees.

## Rider requirements

Open **Ride requirements** before Search. The optional `constraints` object on `uber.quotes.create` supports:

| Field | Rule |
| --- | --- |
| `passenger_count` | Integer 1–6; omitted means 1. Product capacity is enforced. |
| `max_fare_cents` | Nonnegative safe integer USD cents; accepted upfront fare must not exceed it. Cancellation fees are separately consented. |
| `preference` | `any`, `comfort` (Comfort or Black), `large_vehicle` (UberXL), `premium` (Black). Omitted means any. These are hard filters. |
| `arrive_by` | UTC timestamp, inclusive. GUI accepts city-local time with DST ambiguity rejection. |

If no product is specified, select the first eligible product in Standard/Comfort/XL/Black order. Explicit product selection must satisfy all requirements. No match fails atomically with `constraints_unsatisfied`; there is no fallback that silently ignores requirements. GUI product cards explain why incompatible choices are disabled. Editing requirements invalidates an old quote until another Search; reload restores accepted requirements.

Immediate estimated arrival equals current virtual time + 30 seconds matching + configured pickup ETA + 30 seconds boarding + rounded driving duration. Reserved estimated arrival equals reserved pickup + 30 seconds boarding + driving duration. Confirmation checks feasibility again at its current virtual time; a deadline can fail even before quote expiry. Later dispatch delays remain possible, and confirmed trips are not silently cancelled or repriced if their estimate changes. No live traffic model or guaranteed arrival is claimed.

Requirements are copied from quote to trip and receipt and checked during seed validation. They work with reservations and guest riders. Legacy records omit them and preserve their existing behavior.

## Driver cancellation

Infra can send `uber.ride.transition` with status `driver_cancelled` from matched, arriving or arrived. It is forbidden before driver assignment, after starting, or after settlement. The history actor remains Infra; the business reason is Driver cancelled. The terminal trip gets exactly one zero-dollar cancellation receipt with `not_charged`. Rider cancellation still uses its own fee-preview/consent tools.

The GUI shows **Your driver cancelled**, a receipt and **Try again**. After a driver cancellation or no availability, retry restores the route, rider, requirements and pickup time for review. If the pickup is too soon, the rider must change it or explicitly choose Pickup now. Search rechecks eligibility and prices. A new order requires explicit confirmation. **Book another ride** clears the requirements, guest and reservation drafts. There is no automatic rematching or no-show penalty.

For a demonstration, start with `--scenario driver-cancellation`. The first nonhistorical ride cancels after matching; a subsequent explicit retry completes. Agent callers cannot inject this event. Use a fresh `uber-CITY-v9` run after upgrading; pre-0.8.0 runtime envelopes are not migrated.

## Verification

```sh
node apps/uber/tests/requirements.test.cjs
node apps/uber/tests/requirements-integration.cjs
```

Business checks cover constraints, exact budget/deadline boundaries, stale deadline rejection, immutable receipt metadata, forbidden driver transitions and retry. Ten-city browser tests cover impossible-budget failure without a quote, six-person XL eligibility, disabled incompatible choices, reload, forbidden Agent administration, driver cancellation, receipt, and successful explicit retry. Evidence contains ordered screenshots, persisted states and independent MCP reads. These are environment acceptance checks, not model-agent benchmark scores.
