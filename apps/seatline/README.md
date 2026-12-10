# Seatline

Seatline is the first runnable environment for [PR #45](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45). Discover fictional events, select seats, review and buy tickets, transfer tickets and request refunds. All tickets, accounts and USD payments belong to the demo.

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

Open the access URL printed in the terminal. To check a purchase, select **Discover → Explore Winter Sessions**. Select **B11** and **E12**, then select **Hold and review selected seats**. The ticket subtotal is $160.00. Fees are $20.00 and the total is $180.00. Confirm the order, reload the page, then open **My tickets** to find it. The App shows the delivery state and groups tickets by order.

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

## Remaining scope

M2 covers seat and event age restrictions, optional extras and expanded currency scenarios, and separate postponement and venue-change notices. The delivered previews and payments use USD. M2 also covers the remaining scenes, shows, venue map and recipient, and the evaluation dataset described in the [coverage proposal](../../docs/validation/seatline-review/data-plan.md). The two-show fixture supports smoke checks.

Independent human reproduction, provenance and workflow acceptance, any agreed model trials and unified GUI-to-receiver presentation remain open. See [provenance](PROVENANCE.md).
