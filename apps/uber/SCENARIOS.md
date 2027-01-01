# Four reproducible ride scenarios

These checks exercise the passenger business lifecycle against the existing PALE runtime with one synthetic rider, one synthetic driver and the `standard` option. The portable JSON examples use two provisional Chicago endpoints and are shared by the App-only harness and MCP runner. The unified browser acceptance suite separately runs the same four outcomes in all ten city pilots through the actual launcher and automatic driver.

## Ten-city end-to-end acceptance

```sh
node apps/uber/tests/city-scenarios.cjs
```

The same runner covers Chicago, New York, Los Angeles, San Francisco, Seattle, Boston, Washington DC, Miami, Dallas and Atlanta, each with all four outcomes below: **40 combinations, each executed twice after a reset (80 executions)**. It launches the documented CLI with the actual scenario driver, selects local endpoints through browser controls, and reads results through a separate Agent MCP client. The test makes no rider business writes through MCP. Trusted Infra only inspects state and resets between repetitions; the launcher's independent driver controls supply, transitions and virtual time.

Each case starts with the city's empty-history pilot seed, selects its first two published locations, and checks route graphics, quote distance/duration, displayed price, the complete backend status history, final payment state, exactly one receipt, GUI/MCP record identity, reload persistence, reopening receipts through Activity, mobile layout, and absence of external requests/browser errors. Completed cases also drop a booking response to test retry without duplicate trips or charges. Cancellation cases verify the exact free boundary and one second after it. Unavailable cases verify no first-attempt receipt and a new quote/trip after supply returns.

After reset, the complete city seed and initial clock must match the baseline. Both browser executions must produce identical complete business data and final virtual time. Successful receipts use the accepted city-specific quote rather than a Chicago fare constant; cancellation expectations are 0 and 500 cents. JSON reports include all 40 cells, both repetitions, state hashes, business records, and first-pass captures. Failure details and a screenshot are retained when possible.

Output: `.artifacts/uber/city-scenarios/report.json`. The runner exits nonzero unless all 40 cells and all 80 executions pass. Two to five isolated cases run concurrently, using distinct run IDs, browser contexts and launcher ports. Clean-room reproduction includes this matrix as a required stage. [Published acceptance evidence](evidence/MATRIX.md).

This checks one selected directed route per city, not every possible GUI route or full Uber functionality. Separate route-integrity checks cover all 37,244 directed pairs. Historical baselines are covered by the existing history/city integration suites. The fixed fixture clock is a reproducibility setting, not a claim of observed road conditions at that date. Stale cancellation consent remains covered by the controlled Chicago browser suite; this matrix uses the automatic driver's stable cancellation boundary.

## Scenarios and expected results

All offsets below are seconds from **2026-12-08T15:00:00Z** (09:00 Chicago local time). The fixture clock follows the frozen geographic source snapshot.

| Fixture | Timeline | Required final state |
| --- | --- | --- |
| [completed](examples/completed.json) | Quote 0, request 5, matched 30, arriving 60, arrived 210, start 240, completed 667 | One completed trip, one USD 12.23 simulated receipt |
| [free-cancellation](examples/free-cancellation.json) | Quote 0, request 5, matched 30, arriving 60, preview/cancel 150 | One cancelled trip, zero-dollar cancellation receipt, `not_charged` |
| [paid-cancellation](examples/paid-cancellation.json) | Same opening; preview/cancel 151, explicitly accept 500 cents | One cancelled trip, USD 5.00 cancellation receipt, simulated `succeeded` |
| [unavailable-retry](examples/unavailable-retry.json) | Supply off 0, first request 5, unavailable 30; supply returns and fresh quote 60, new request 65; matched 90, arriving 120, arrived 270, start 300, completed 727 | First trip remains unavailable and uncharged with no receipt; second trip completes with one USD 12.23 receipt |

## Fixture rules

- All prices use integer USD cents. Fare = max(700, 300 + round(distance_km × 150) + round(baseline_minutes × 25)); this route yields 1,223 cents. There are no extra taxes, tips or surge charges in this fixture.
- Quotes expire after 180 virtual seconds and can create only one trip. At the exact expiration instant they are invalid. A rider can have only one active trip.
- Pickup ETA is a fixed synthetic 180 seconds measured from matching. It is separate from the passenger route's 427-second duration (426.1 seconds rounded up). Driver arrival and trip completion cannot precede these respective minimums.
- Cancellation before matching is free. Cancellation at or before `matched_at + 120 s` is free; later pre-start cancellation costs 500 cents. The preview reports the boundary and current fee. Cancellation must provide `accepted_fee_cents`; a changed fee is rejected without mutation.
- Only requested/matched/arriving/arrived trips may be cancelled. Terminal states cannot be reopened, and an ongoing trip cannot use the pre-trip cancellation tool.
- Completion and cancellation atomically create exactly one receipt and set the simulated payment outcome. Free cancellation is `not_charged`; positive amounts are `succeeded`. Unavailable requests have no receipt and are `not_charged`.
- These are deliberately authored simulation rules, not a representation of Uber's current pricing or cancellation policies. Real dispatch, payment failures, automatic rematching and concurrent vehicles are outside this four-scenario baseline; additional reservation, guest, passenger-constraint and driver-cancellation suites are documented in BOOKING.md and REQUIREMENTS.md. The passenger GUI now covers these four scenarios; see [WEB.md](WEB.md).

## Runtime ownership

Agent tools expose `uber.locations.list`, `uber.quotes.create`, `uber.rides.request`, `uber.rides.get`, `uber.rides.list`, `uber.rides.cancel_preview`, `uber.rides.cancel`, and `uber.receipts.get`. Writes require the observed `expected_version` and retry-stable `request_id`.

Infra calls `env.apply_event` with `uber.ride.transition` to advance matching/arrival/trip stages, and `uber.supply.set` to control supply. These controls are absent from Agent discovery. The test runner schedules events explicitly and uses `env.advance_time` before passenger actions. Advancing the clock alone never manufactures dispatch events. Reads never mutate business state. The default `scenario` policy is read-only; the runner selects `sandbox` through Infra to allow passenger writes.

The App only uses `ctx.virtual_now` for business times. Core owns persistence, account/run isolation, version checks, rejection atomicity, reset and request/event deduplication. Receipt IDs represent local business receipts, not payment-provider transactions or the Core's idempotency receipts.

## Reproduction and evidence

```sh
# From the repository root: real stdio MCP with separate Agent and Infra processes.
node apps/uber/scripts/run-scenarios.cjs

# Common independent package/host verification.
npm run app:verify -- --app apps/uber --output .artifacts/uber/app-verification.json

# Portable App-only unit checks and examples.
node --test apps/uber/tests/business.test.cjs
node apps/uber/examples/run.cjs
```

The MCP runner uses temporary local state, loads the seed, runs each scenario, restarts its Agent process, resets through Infra and replays the exact same request/event IDs. It compares full business data and final virtual time and records their SHA-256 in `.artifacts/uber/scenarios.json`. Core epochs and wall-clock audit/transport metadata intentionally differ across runs and are excluded from the business comparison. The report includes final data and the second-run action trace.

The runner also checks that all reads preserve state, every write/event retry returns its original receipt without another mutation, changed content cannot reuse an ID, stale versions are rejected, quote expiry and fee-consent boundaries hold, invalid events preserve the clock and business state, and separate runs remain isolated. The App-only suite checks legal transitions, settlement consistency and invalid seeds. These are boundary assertions supporting the four scenarios, not additional scenario fixtures.

To start the App manually, use separate terminals with the same run and state directory, starting Infra first:

```sh
node apps/uber/service.cjs --role infra --run uber-demo --state-dir .artifacts/uber/manual --initial-profile sandbox
node apps/uber/service.cjs --role agent --run uber-demo --state-dir .artifacts/uber/manual
```

These commands serve MCP over stdin/stdout; use an MCP client to invoke tools. Geographic collection/routing is not part of scenario execution. The frozen source files and their review status remain unchanged.

The four-scenario matrix uses default UberX/`standard` pricing. `tests/web-pages.cjs` separately verifies all four product quotes through the browser and MCP, including completion and receipt export for UberXL. `tests/business.test.cjs` settles each product and rejects altered pricing. These checks do not imply the full ten-city × four-scenario × four-product matrix has run.

## Prewritten Infra events

For a ride created during a run, send `uber.ride.transition` with a payload like
`{"selector":"current_unfinished","status":"matched","driver_id":"synthetic-driver-1"}`.
Use the configured driver ID for matching and omit it for other transitions.
Choose exactly one target per event. An explicit `trip_id` always addresses the specified trip.
The selector resolves the bound account's sole unfinished ride at execution, including scheduled or guest bookings.
No match returns `no_unfinished_trip` and multiple matches return `ambiguous_trip`.
A rejected event cannot advance the virtual clock or revision. No event waits for a future ride.
Use fresh IDs for subsequent events. A duplicate of a committed event returns the original result.

The MCP runner defines all driver events before the first booking. It cancels ride A, verifies the empty interval,
books B and replays A's cancellation after B matches. Only B completes and pays. Reset repeats the same script.
