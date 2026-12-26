# Seatline

Seatline is the first runnable environment for [PR #45](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45). Browse published concerts and theatre listings, select seats, review and buy tickets, transfer tickets and request refunds. All tickets, accounts and HKD and EUR balances belong to the demo.

## Run the App

Use Node 18 or later. Copy `apps/seatline` to any directory. Run these commands inside the copied folder.

```sh
npm test
npm run example
```

The business tests and example run offline without PALE or npm dependencies.

For the GUI, real MCP tests and connected example, also use the public PALE Runtime from base revision `40393ae0b3678ed39435542f184b6b4c48c08ea4`. Set `PALE_RUNTIME_ROOT` to its `runtime` directory. Install the Seatline data registration from this candidate at `runtime/registrations/seatline.json` in that directory. It lets the standard resource interface verify that the current caller can read the show before returning its map. The registration is part of the platform assembly and is subject to Infra review. The stock Host serves the App's stylesheet at `/style.css`.

```sh
export PALE_RUNTIME_ROOT=/path/to/public-checkout/runtime
npm run test:runtime
PORT=8793 SEATLINE_STATE_DIR="$(mktemp -d)" npm run demo
```

Open the access URL printed in the terminal. To check a purchase, select **Discover → Explore A Ceremony of Harp & Carols**. Select **B11** and **BA12**, then select **Hold and review selected seats**. The ticket subtotal is HK$820.00. Fees are HK$20.00 and the total is HK$840.00. Confirm the order, reload the page, then open **My tickets** to find it. The App shows the delivery state and groups tickets by order.

The demo has a separate trusted actor. Alex accepts eligible invitations and return requests. Jo leaves invitations pending so you can check cancellation. The actor releases due tickets and advances eligible refunds through their stages. It follows the demo's virtual time. Task authors control the clock, user permissions and organizer events through public Infra MCP.

For the connected example, set the public Mail and Calendar package paths explicitly, or use the default packages in the runtime checkout's `examples/apps` directory.

```sh
SEATLINE_MAIL_PACKAGE=/path/to/mail \
SEATLINE_CALENDAR_PACKAGE=/path/to/calendar npm run connected
```

To reproduce the browser checks offline, make Playwright 1.56.1 and its Chromium browser available before disconnecting. Point to the installed Playwright module and, if needed, its browser cache.

```sh
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright \
PLAYWRIGHT_BROWSERS_PATH=/path/to/chromium-cache npm run test:browser
```

The suite covers the mixed-tier purchase, saved order, transfer, cancellation, return, organizer date changes, stale checkout prices and refunds. It also cancels a show after a purchase and verifies a refund for a ticket whose entry pass was never issued. See [validation](VALIDATION.md) and the [workflow evidence](evidence/README.md).

## Refund, reschedule and interface rules

- The purchaser account can request a refund for a ticket held by its owner before or after an entry pass is issued. The current event policy, deadline, ticket state and transfer state determine eligibility. The preview shows the refundable amount, retained fees and currency. A refund credits the original payment reference once, when it reaches **Paid**.
- On a date change, Seatline shifts doors and the transfer deadline with the start. An unopened delivery window moves with the show. An already-open window stays open. The organizer sets any revised refund deadline explicitly. A refund deadline can fall after the event date under a published cancellation or reschedule policy.
- `max_total_cents` is a per-purchase limit. A refund requires a current refund mandate. Its amount is independent of the purchase limit.
- The App exposes 27 Agent tools. The 25 in the approved plan are joined by `seatline.workspace.get` and `seatline.maps.get`, both reads.
- Trusted event payloads use `source_ref`. Transfer decision records store it as `decision_source_ref`. Transfer business selectors default to `kind: "send"`; set `kind: "return"` for a return. Exact IDs can identify either type.
- Mail envelopes use `source_object.object_type: "ticketing_record"`. The envelope retains the source object ID. The message text uses event and seat names.

## Programmes and controls

[Current browser evidence](../../docs/validation/seatline-review/revision/README.md) · [Sources and licensing](PROVENANCE.md) · [Layout comparison](evidence/layout/README.md)

Select Past events and 2025-01-10 for an archived Hong Kong performance. Select Upcoming, Vienna and Musical to try Chicago. Enter an age for every restricted seat. A printed programme is optional, charged once per order and excluded from refunds. Purchases and refunds use the original currency. Only a mandate in that currency can authorize the purchase. There is no exchange rate.

Use the browser clock and binding in fixtures/clock.json and fixtures/binding.json. The default minimal.json has an active order. postponed.json starts after an accepted transfer and postponement. history.json adds eight prior purchases, three paid refunds and five admissions. All three retain both maps, three recipients and the same six upcoming shows and 57 past performances. See the load and reset cases in tests/runtime.test.cjs. To regenerate, run the following inside the App.

```sh
python3 -B scripts/build-package.py
node scripts/scenes.cjs
node scripts/count-dates.cjs fixtures/history.json
npm test
npm run test:runtime
```

The 13 trusted event types include seatline.show_changed. Use status postponed for an unknown new date. Reschedule with starts_at when known. A venue_changed event requires venue_notice with the replacement location and arrangements. Both pause sales, transfers and admission. The original order, notice and current refund terms remain available. Moving a customer to replacement seats at a different venue requires a new booking. The demo does not silently remap a credential.

Independent human acceptance and any agreed model trials remain open.

### Family matinee task integration (#368)

Run `node examples/matinee.cjs` for the replacement `data`, `binding` and `virtual_now` to pass to Infra's `env.load_seed` alongside a fresh request ID and current expected version. Merge the sample binding with the Task's other account bindings. The example is entirely fictional. It starts May 23, 2027 Pacific, with a December concert order and notice, seven June performances, a separate USD balance and a $400 per-purchase mandate. Load the matching Mail account, then publish the historical confirmation before the first hint. The Task owns the other personal history and the schedule. This example adds no future events to the Agent's starting data.

- Read `seatline.seats.list` and purchase preview line items. For this venue, require consecutive numbers within one section, row and block, and at least one aisle flag. E4 and E5 flank the aisle. Aisle access is independent of wheelchair designation. With no chart asset, `maps.get` returns the structured plan as JSON.
- Use Infra's standard `env.advance_time` and `env.apply_event` with unique event IDs and source references. On May 27 at 10:00 PDT send `seatline.show_changed` for `jun19-matinee`, status `rescheduled`, starts_at `2027-06-18T19:30:00-07:00`, refund_deadline `2027-06-01T23:59:00-07:00`, refund_allowed and refund_fees true. Publish the notice via Messaging. Existing orders retain their IDs and seats. Inspect current_starts_at on the order and the latest policy on the show. The deadline is exclusive. A request and a settled refund are separate records. Infra controls delivery and payment acknowledgements.
- At `2027-06-08T09:00:00-07:00` send `seatline.sold_out` with show_id `jun26-matinee` and source_ref. This closes all unsold inventory in one event. A valid hold remains usable until expiry or release. Other shows and existing tickets are unaffected.
- Run `node --test tests/matinee*.test.cjs` with the public runtime and Mail package. This covers both transaction orders, a centre-aisle alternative, expired holds, a missed deadline, a real Mail readback and reset.

For a historical Mail replay, start Mail at the December notice timestamp, publish that notice, then synchronize clocks before the first live action. The Mail receiver stamps delivery at its own virtual time. Run `node tests/browser-matinee.cjs` to exercise the mobile map, aisle labels, preview and purchase on the public Host.
