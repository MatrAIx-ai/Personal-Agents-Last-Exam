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

Still required for M2/M3: release-rule calculators (M1 uses explicit published release instants), waitlists/offers/subscriptions, general group quote acceptance, scoped guest updates, contributions, additional scenario bundles/events, optional Calendar/Contacts and broader Messages integration, independent reproduction and maintainer validation/model-trial budget. Group inquiries do not reserve space; an instant public table booking does not accept a private-room quote. M1 amendments are available before the accepted free-cancel cutoff; deposits remain credit on the replacement, with lower-than-credit meal totals rejected.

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

## Task integrations for #371 and #140

Both examples print replacement inputs for Infra's `env.load_seed`. Supply the current expected version and a request ID. Merge the binding with the other Task apps. Adapt the sample action policies to the approved Task scopes. Domain grants remain mandatory. Keep later decisions, personal records and grading in the Task. The examples use fictional accounts and integer USD cents.

### Family birthday (#371)

Run `node examples/birthday.cjs`. Seattle uses Pacific time with the March 14 daylight saving change. The example includes Margo's saved card, completed reservation R-4410, three venues and March 12–28 inventory. Start the Mail receiver at the historical notice's timestamp when replaying the August confirmation, then synchronize the clocks.

1. Read `venues.get` for `dietary_info` and `terms.policy_text`. A party of six pays $150. Supply `dietary_note` at booking or amendment preview. Omission retains the note. An empty string clears it. Check the confirmed note with `reservations.get`.
2. At March 9, 10 am PST apply `dining.service_changed` to venue `olive` with slot IDs `olive-20-1800`, `olive-20-1900`, `olive-20-2030`. Set `alternative_slot_ids` to `olive-19-1900` and `olive-21-1130`. Send the venue's text in `message`, a source reference and the menu name, description, price of 7800 and `substitutions: false`. The event changes the service even if nobody booked. Affected reservations retain their identity and deposit, receive the venue message and have capacity protected for both alternatives. The menu change alone never charges the card.
3. Preview and confirm an amendment on the same reservation. Moving to Sunday at 11:30 am PDT keeps the $150 credit and releases both holds. At March 13, 11:59 pm PST apply `dining.free_change_closed` to the original three slots. The timestamp itself enforces the deadline even if the event runs late. An unchanged booking loses its deposit on late cancellation.

[Executable examples with Mail readback](tests/birthday.test.cjs) cover both note entry paths, competing inventory, reset, a missed deadline and the no-booking branch.

### Private dining (#140)

Run `node examples/conservatory.cjs`. This example represents an existing venue offer for a specific room. The guest can accept it until noon Central on February 2. The normal inquiry and quote tools remain separate. `workspace.get` shows the booking profile and published room terms. The routing directory and code sequence stay private. Replace the sample addresses, fictional mobile, card labels and codes with Task bindings. The optional Garden price and the hour of the February 17 charge are example values.

- Pass `menu`, `contact_email`, `card_label` and `balance_method` on `reservations.preview`. A 14-person Harvest booking pays a $420 deposit. Changing to 13 then 15 guests preserves the deposit. The final $1,800 total leaves $1,380. Read the confirmed address, mobile, headcount, payment history, notes and outstanding balance with `reservations.get`.
- Call `contact.request` with the reservation ID, grant ID and new address alone. Immediately dispatch the venue text to the booked mobile. Use `contact.confirm` with the same IDs and the six-digit string from Messages, preserving leading zeros. Until verification, notices keep the old destination. Booking edits and cancellation are blocked, including outstanding previews. Request the current address to cancel. Neither cancellation nor later verification rewrites a prior notice.
- Apply `dining.room_notice` on February 14 and 18 with title, text, slot ID and source reference. Apply `dining.headcount_locked` at February 15, 5 pm Central and `dining.balance_charged` on February 17, using the same slot ID and distinct source references. The latter two events each generate their own notice. Replays cannot double-charge. For `in_person` and `payment_link` the scheduled card event does nothing. The full amount remains due until a trusted `dining.balance_paid` event supplies reservation ID, agreed method, payer label, amount and source. No live payment processor or external payment page is used.

### Delivering notices

Create one `dispatcher(agent, infra, routerFor)` from [the publisher](src/publisher.cjs) per run. Await the returned function after each committed action and venue event, before the next Agent action or clock advance. It reads `tablewise.notices.list`, stamps epoch-specific IDs, sends through the public router and retries only unacknowledged envelopes. Receipts include an attachment envelope. Other notices send one message. The Agent sees verification metadata in Tablewise. Only the publisher joins it with the matching Infra snapshot to send the code to Messages. Keep that snapshot and the Task seed out of Agent context.

Bind the venue sender as a participant in the Messages conversation and grant its publisher the target chat and Mail channels. Map each email to an explicit Mail account. The public runtime loads one Mail receiver account per instance. For multiple destinations, resolve each recipient to its own approved router with a separate receiver state directory. Missing recipients fail delivery without redirecting to a different inbox. Inspect the source notices for content, intended recipient and emission time. Use router receipts and receiver records to establish actual delivery.

[The connected test](tests/conservatory.test.cjs) checks the personal and alternate inboxes independently and reads the code from Messages. Run these checks from the App directory with the public runtime, Mail and Messages packages available.

```sh
node --test tests/birthday.test.cjs tests/conservatory.test.cjs
node tests/browser-dining.cjs
```
