# Reservations and guest rides

App 0.8.0 retains scheduling and guest riders to the same authenticated account, MCP tools, persisted state, and reset mechanism as immediate rides. All cities use their own timezone: Chicago, New York, Los Angeles, San Francisco, Seattle, Boston, Washington DC, Miami, Dallas and Atlanta. All four synthetic products support both options.

## Rider flow

1. Choose pickup and destination, then **Pickup now**. Enter a city-local date and time, shown alongside the simulation clock, and select **Next**. **Clear · Pickup now** restores immediate booking.
2. Select **For me → Order ride for someone else**, enter a synthetic name and international phone number, and select **Done**. **Me** restores the account rider.
3. Search, choose a product, review the reservation/rider/price and select **Reserve ride** or **Confirm ride**. Changing any draft preference invalidates the old quote until Search is selected again. Changing products preserves both preferences.
4. View the saved ride in Activity. Cancel through the fee-preview/explicit-consent dialog, or let Infra drive it to completion. Trip details, receipt queries, receipt HTML download and printing preserve the pickup and guest. Reload and Back/Forward restore quote preferences.

## Simulation contract

- Quote eligibility: pickup is 30 minutes through 30 elapsed days after **virtual time**, inclusive. UTC timestamps are canonical; the browser converts city-local time. Nonexistent and ambiguous daylight-saving times are rejected in the browser. MCP callers can specify an unambiguous UTC instant.
- The existing 180-second quote TTL still applies. Confirmation must precede dispatch, with at least `pickup_eta_s + 30` seconds remaining. A consumed quote cannot create another order.
- `scheduled → requested → matched → arriving → arrived → in_progress → completed`. A reservation can also cancel before starting, or become unavailable after dispatch. Infra cannot dispatch before pickup minus `pickup_eta_s + 30`; a ride cannot start before its pickup time. Late Infra events can yield late pickup; there is no on-time guarantee.
- The trusted demo driver jumps virtual time to dispatch on its next tick. Scenario modes for free/paid cancellation instead pause at pickup minus 60 minutes / one second later. No browser or Agent tool controls Infra time.
- **Authored cancellation rule:** free until exactly 60 minutes before reserved pickup, then the configured fee (fixtures: $5), including before matching. An advance booking less than 60 minutes away therefore has a cancellation fee immediately. The UI discloses this before confirmation. Immediate rides retain their existing matching-based rule. These are simulated policies, not a claim about current Uber terms.
- Existing route/product pricing is unchanged: no reservation or guest surcharge, no real payment. The accepted quote is settled once. No-supply outcomes are uncharged and have no receipt.
- One unfinished order per bound account, including reservations and guest orders. Guest details do not create an account or change ownership, authorization or billing. This version does not support several concurrent bookings, contacts, messaging, recipient accounts, wait-time penalties, recurring reservations or editing a confirmed booking. Cancel and create a new quote to change a confirmed booking.
- Guest input: trimmed name (1–100 characters, no control characters) and `+` followed by 8–15 digits, beginning with a nonzero digit. The contact is retained in the simulated order and receipt; no SMS, call or Uber request is sent. Use synthetic contact details.
- New fields are optional in legacy fixtures. No automatic migration of pre-0.8.0 runtime envelopes is provided; use a fresh `uber-CITY-v9` run. Existing synthetic historical trip data remains unchanged.

## MCP example

Obtain the current state version with `uber.view.get`. Use the returned virtual time to select an eligible UTC pickup. For the default fixture clock (`2026-12-08T15:00:00Z`), a Chicago pickup at 10:00 on December 9 is `2026-12-09T16:00:00.000Z`.

```json
{
  "name": "uber.quotes.create",
  "arguments": {
    "origin_id": "osm-way-508746580",
    "destination_id": "osm-way-202372249",
    "ride_type": "comfort",
    "scheduled_pickup_at": "2026-12-09T16:00:00.000Z",
    "rider": {"name": "Taylor Example", "phone": "+12025550123"},
    "expected_version": {"epoch": 1, "revision": 0},
    "request_id": "guest-reservation-quote"
  }
}
```

Use the actual current version, not the illustrative version above. Confirm the returned quote with `uber.rides.request` and the quote response version. Omit `scheduled_pickup_at` for immediate pickup; omit `rider` for yourself. `uber.rides.list` supports `status: "scheduled"` and name search. Receipt and trip reads include the same optional fields. Ownership remains the bound account. Phone is not indexed in history search; month and sort filters continue to use order creation time.

## Verification and reference scope

```sh
node apps/uber/tests/booking.test.cjs
node apps/uber/tests/booking-integration.cjs
```

Business tests cover timing/consent boundaries, invalid inputs, state tampering, dispatch timing, settlement, no supply/retry, DST and deterministic replay. Browser acceptance covers every city with two identical reset/replays of a reserved guest ride, product switching, reload, draft invalidation, Activity, receipt, mobile layout, reserved self cancellation and immediate guest cancellation. Mutations use the GUI; independent Agent MCP reads verify persisted results; dispatch/reset use Infra. The clean-room runner includes both suites as well as the previous four-scenario city matrix.

The public [pickup selector](evidence/references/2026-12-14-web/pickup-time.png) and [rider selector](evidence/references/2026-12-14-web/rider-selector.png) inform the entry controls and labels. Authenticated guest form, reservation checkout and driver behavior remain unobserved. The new flow is a functioning simulation, not verified pixel or policy parity with all Uber screens.

Driver cancellation and supported rider constraints are documented in [REQUIREMENTS.md](REQUIREMENTS.md).
