# Tablewise — restaurant reservations, M1

Original OpenTable-inspired diner App for approved proposal #40. Proposal text is unchanged. Node 18+, public runtime 1.6.0/Core 1.2.0; offline and no account/API keys.

From the checkout:

```sh
node runtime/web/server.cjs --app tablewise --registry apps/tablewise/registry.json --run tablewise-demo --port 8791
node --test apps/tablewise/tests/*.test.cjs
npm run app:verify -- --app apps/tablewise --output .artifacts/tablewise-public.json
node apps/tablewise/examples/run-connected.cjs
```

Open the access link printed by the server. The GUI uses the same Agent MCP handlers. Trusted user grants, venue quotes, stock changes and actual refund evidence enter through Infra events; the GUI cannot issue its own authority or mark refunds paid.

The demo includes 48 anonymized public listings and six scenario venues, explicit released sittings, expiring protected holds, exact previews, atomic booking/deposit, strict 150-minute start gap and synthetic two-booking overlap profile, amendment/cancellation, original receipts, group inquiry/venue replies and Mail text/file delivery. Prices use integer USD cents; service/tax are each rounded on food. Failed changes preserve the original. Paid refunds require source evidence. Tool names use `tablewise.*` as required by Core; trusted events retain proposed `dining.*` names.

Historical records begin 2025-01-01, as corrected by the reviewer on 2026-11-24. The Task timeline starts 2026-01-01; this demo starts 2026-11-24 and offers November 28–29 sittings. History contains 23 monthly outings, independently of the active outing. Null venue attributes mean unknown. These are fixture scales for M1, not the complete proposed scene collection.

Still required for M2/M3: release-rule calculators (M1 uses explicit published release instants), waitlists/offers/subscriptions, group quote acceptance and headcount locks, scoped guest updates, contributions, additional scenario bundles/events, optional Calendar/Contacts/Messages, independent reproduction and maintainer validation/model-trial budget. Group inquiries do not reserve space; an instant public table booking does not accept a private-room quote. M1 amendments are available before the accepted free-cancel cutoff; deposits remain credit on the replacement, with lower-than-credit meal totals rejected.

Original receipt strings and hashes are immutable. `tablewise.notices.list` supplies stable source-owned Mail envelopes; Infra routes explicitly, and delivery failure leaves bookings intact. Reset affects this App only and returns its loaded baseline/clock. Export receipts/audit before reset; the runner coordinates other Apps and scheduled sessions. Resource mapping in `runtime/registrations/tablewise.json` needs normal Infra review.

See [provenance and licensing](PROVENANCE.md). Public Files/Mail package contracts and launcher reused under repository MIT. Reference: https://www.opentable.com/ informs search, available-time and reservation-management interactions; no product source, photography, logos, customer data or actual restaurant policies copied. All reservation/payment effects are simulated.

## Review revision

The [review evidence](../../docs/validation/tablewise-review/index.md) links the
OpenTable captures, ordered browser workflows, layout report, and dataset counts.
The Discover page has filters, a neighborhood map, and a page for each venue.
The booking review has a route that stays available until the preview expires or
the booking completes. The Dining plan page shows each guest's reply and the
audience of each dietary note. The host can edit the plan name and intended group
size. Guest replies use trusted events.

Run the deterministic evaluation history check from the checkout root.

```sh
python3 -B apps/tablewise/scripts/build-package.py
node apps/tablewise/scripts/build-ui.cjs --check
node apps/tablewise/scripts/report-history.cjs
```

The history checker loads `fixtures/evaluation.json` into a temporary run. It uses
`fixtures/evaluation-clock.json` so the evaluation records can include December
2026. Use a task-specific cutoff to select the history visible before that task
starts. The booking demo keeps its November clock and short summary list.

Styles and venue pictures come from the App controller on the stock Web Host.
The proposed venue resource registration permits the Agent to open the original
menu file. With no registration, the venue page still shows current terms and
reports that the file is unavailable. A maintainer must review the registration.

The approved plan names a publish tool. This implementation uses
`tablewise.notices.list` to supply stable notice events. The runner sends them
through the public router. The connected check verifies the Mail record, exact
receipt bytes, retry, and denial. The reviewer agreed to this interface. The publisher includes the source epoch in message and attachment IDs so identical record IDs from two resets deliver separately.

## Review follow-up

[Current evidence and usage](../../docs/validation/tablewise-review/revision/README.md) · [Layout differences](evidence/layout/README.md) · [Directory selection](fixtures/collection.json)

To export a history slice, run from the App directory. Use an ISO timestamp with an explicit offset. The optional second argument is the output path. The default is cutoff.json.

```sh
node scripts/report-history.cjs --cutoff 2026-06-15T12:00:00-07:00 /tmp/tablewise-june.json
node scripts/report-history.cjs
node --test tests/rooms.test.cjs
```

The first command keeps whole historical outings whose evidence precedes the cutoff. It excludes incomplete chains, filters future reviews and removes the later directory metrics for earlier runs. If the active plan is dated later, an empty current plan takes its place without a booking grant. The script loads the slice through env.load_seed at that clock, updates dataset counts, reads the records and sample receipt bytes through a different Agent and writes the data after validation. When using a different registry, retain the matching menu bundle and binding. See the loader in scripts/report-history.cjs.

For a room example, choose Sumac House on November 28 at 7 PM and add the 6:15–6:55 alcove before preview. A booking or amendment can select a published quiet_space by room_id, starts_at and ends_at. Omission on amendment retains the room. Explicit null releases it. A closed room cannot be selected or confirmed. Trusted dining.room_visit events track enter and exit times by person and room. The quiet space holds two. Main capacity follows the guarantee. Use dining.attendance_closed after both intervals and all exits. With refund_difference_after_attendance enabled, a cheaper replacement carries the paid deposit. The excess is due but cannot post until attendance closes and dining.refund_recorded supplies proof. The task supplies attendees, invitations and individual allocations.
