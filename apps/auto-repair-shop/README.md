# Auto Repair Shop Portal

A resettable customer portal of one fictional repair and collision shop, seen from one customer's account. The shop may not start a repair line until the customer has authorized that exact line of that estimate revision, and authorizing a line makes the customer liable for whatever no insurer or warranty pays. The App records what the customer authorized, on which revision, at what time, and what that cost; a Task supplies the customer, their history and the scenario. All records are synthetic. Public consumer pages on auto repair and shop-software estimate approval informed the workflow and the layout of the page; no shop, insurer, vehicle make, price list or customer record was copied. One thing in the data is real: how the shop's price level moves over 2025 and 2026 follows two published price indexes (see [Data](#data)).

Approved scope: [environment proposal](../../proposals/environment/auto-repair-shop.md) (PR #245, approved at `4603a08`). Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 1.0.0.

Evidence for this version, with a verdict for each workflow and what is not delivered: [evidence/README.md](evidence/README.md).

## Status

Milestones M1 to M4 of the proposal are delivered: the first runnable version (v1, M1 to M3), revised after the implementation review of 2026-11-30, and M4: the three remaining Web views with the browser actions the first three did not offer, and the six scenario seeds with their reference walkthroughs. M5, the independent reproduction, is prepared and waits for a reviewer. What the review found and what changed, and what M4 adds, are listed in [evidence/README.md](evidence/README.md).

| Area | State |
| :--- | :--- |
| W1, vehicles, history and shop rules: `account.get`, `vehicle.history`, `policy.get`, `order.get`, `estimate.get`, `ledger.get`, `activity.list` | Implemented |
| W2, appointments: `slots.search`, `appointment.book`, `appointment.reschedule`, `appointment.cancel`, and the `visit.resolve` event | Implemented |
| W3, estimates, coverage and authorization: `authorization.preview`, `authorization.submit`, `warranty.request`, and the `estimate.issue` and `coverage.update` events | Implemented |
| W4, completion, invoice, payment and pickup: `payment.preview`, `payment.submit`, `pickup.set`, and the `work.update`, `payment.post` and `vehicle.release` events | Implemented |
| The three computed fees: diagnostic fee and waiver, restocking fee, storage | Implemented |
| Seed / live data schema, record invariants on load and after every commit, reset | Implemented |
| Default seed and its generator | Implemented |
| The shop's price list in force and its catalog of 70 standard labor, part and sublet items, read with `policy.get` | Implemented |
| Web views: Estimate & repair, Review the estimate, Appointments, Invoice & payment, My garage, Activity (the proposal's repair-order, decision-review, appointments, invoice-and-ledger, garage and activity views) | Implemented as the package's own page, written for the customer: an address for every view and vehicle, a booking page that stands alone as the reference's does, and a page that follows changes made elsewhere by itself (see [gui/README.md](gui/README.md), also for what the views do not cover) |
| Real-browser sequences for the six views, at desktop and phone width, with a reference comparison | Recorded: 7 sequences, 56 frames in [evidence/gui/](evidence/gui/README.md), checked by `npm run test:browser`; each reference picture stands beside its frame in [evidence/reference-comparison.md](evidence/reference-comparison.md); the booking page is measured against the reference's live booking page in [evidence/layout/](evidence/layout/README.md) |
| Evaluation history covering 2025-01-01 to 2026-12-31, with a monthly coverage report and a load-and-read-back check | Delivered in [data/evaluation/](data/evaluation/README.md): three accounts, six vehicles, 42 repair orders, all synthetic, priced by a real price index |
| Evidence index | [evidence/README.md](evidence/README.md) |
| The six scenario seeds (seven files: the collision repair as a pending and an approved twin), each with a reference walkthrough of Agent calls and Infra events | Delivered in [data/scenarios/](data/scenarios/README.md) (M4); every walkthrough replays on the public runtime with `npm run example:scenarios` |
| Independent fresh-environment reproduction | Prepared (M5): [evidence/reproduce/](evidence/reproduce/README.md) has the steps and `dev/reproduce.sh`; the author's dry run in a fresh clone passed. The independent run waits for a reviewer to be named |

## Run it

Node.js 18 or later; no package installation. From this directory, using only this package:

```sh
npm test          # node --test tests/business.test.cjs
npm run example   # node examples/run.cjs
```

Against the public runtime (real MCP over stdio with separate Agent and Infra connections, and the Web Host over HTTP), from this directory inside the public checkout:

```sh
npm run test:runtime   # node --test tests/runtime.integration.cjs
```

Each run starts from fresh state in a temporary directory and removes it afterwards. Set `ARS_STATE_DIR` to keep the state and `ARS_EVIDENCE_DIR` to export the snapshots the tests take.

The Web views in a real browser, the evaluation history on the public runtime, and the page to try by hand:

```sh
npm run test:browser         # node tests/browser.walkthrough.cjs --check
npm run example:evaluation   # node examples/evaluation-history.cjs
npm run example:scenarios    # node examples/scenarios.cjs: replays every scenario walkthrough
npm run serve                # node dev/serve.cjs: starts the Web Host on the packaged seed and prints the access link
node dev/serve.cjs --scenario backorder-alternative   # or on a scenario seed, or --evaluation ars-marisol for two years of one account
```

The browser check needs an installed Chrome, Chromium or Edge (or `ARS_BROWSER` naming one) and installs or downloads nothing. It works the page with the mouse and the keyboard, reads the same run back through separate Agent and Infra MCP connections after every step, and fails when the result differs from the record in `evidence/gui/`. On every frame it also fails when the visible text shows a record ID, a stored instant, an amount in cents, a tool name or a rule code, or when the page is wider than the screen. The page has no drop-down list and no date field of the browser's own, so the check does not depend on the system's language or date order.

From the repository root, the public verifier:

```sh
npm run app:verify -- --app apps/auto-repair-shop --output .artifacts/auto-repair-shop.json
```

The package brings its own registry, `registry.local.json`, for launching it on its own. Start the Infra connection first, then the Agent connection for the same run and state directory:

```sh
node runtime/mcp-server.cjs --app auto-repair-shop --role infra --registry apps/auto-repair-shop/registry.local.json --run demo --state-dir <state-dir> --initial-profile sandbox
node runtime/mcp-server.cjs --app auto-repair-shop --role agent --registry apps/auto-repair-shop/registry.local.json --run demo --state-dir <state-dir>
```

These are MCP servers on stdio. The business Web interface is served by the public Web Host on loopback; open the access link it prints:

```sh
node runtime/web/server.cjs --app auto-repair-shop --registry apps/auto-repair-shop/registry.local.json --run demo --state-dir <state-dir> --profile sandbox
```

The page and the MCP tools are two entrances to the same handlers and the same stored records. Inclusion in the repository's shared registry is a maintainer decision and is not part of this package.

## How it behaves

- **One account, one shop.** One App instance holds one customer account with its vehicles. The service advisor, technicians, parts suppliers and payers are not accounts: what they do arrives as Infra events.
- **A repair order** is one visit of one vehicle: `open`, then `ready`, then `released`. While it is open, status reasons (`awaiting_estimate`, `awaiting_authorization`, `waiting_parts`, `work_in_progress`, `awaiting_completion`) are derived from its lines and are not stored.
- **Money does not move.** A payment is a record. Amounts are integer cents of one currency. Line amounts, coverage decisions and payments are task data; the App computes only sums and the three fees below.
- **Line-exact authorization.** A decision names one line of one estimate revision: `authorize`, `decline`, `hold` or `revoke`. A line moves `pending → held | authorized | declined` by the Agent and `authorized → in_progress → completed` by events. Work never starts on a line that is not `authorized`. A supplement needs its own authorization.
- **Coverage.** A payer's decision on a line is `pending`, `approved` with an amount, or `denied`. The customer's share of a line is its amount minus approved coverage, capped at the line amount; pending or denied coverage counts as zero. A line with no coverage record is the customer's to pay.
- **The three fees.** The diagnostic fee is charged on a visit whose service type is diagnostic and is waived at `ready` when the completed labor, part and sublet lines reach the policy threshold. The restocking fee is a percentage of a special-order part line that is revoked after the shop reported the part ordered while the line was authorized. Storage costs nothing on the ready day and the free days after it; each calendar day started after that, in the shop's time zone, is charged through the release day. Reads show accrued storage as a projection and count it in what the customer owes; it is posted to the ledger in the same commit as a customer payment or a release.
- **Time.** Expiry, the appointment cutoff, the warranty window and storage are evaluated against the App's virtual time when a write or an event is applied; reads derive them and change nothing. Nothing changes state by time alone, so there is no scheduler and there are no expiry events.
- **A preview is a read.** `authorization.preview` and `payment.preview` store nothing and return the version they were computed from, to be passed as `expected_version` to the write.
- **Sentences are written for the customer.** The text of a notice, a receipt and a refusal names a vehicle by year, make and model, a line by its description (a part with its grade), a person by name, a time as the shop's wall clock ("Tue, Mar 3, 2026, 10:00 AM") and an amount in the shop's currency ("$195.75"). The page shows these sentences as they are. Record IDs, stored instants and integer cents are in the structured fields beside the text (`refs`, `details`, `line_id`), where a program reads them. Two kinds of message keep IDs, because their reader wrote those IDs: a `not_found` repeats the ID it was given, and a rejected Infra event names records by ID for the Task author.

### What the customer owes, and what a payer owes

The customer and each payer are settled separately.

- **The customer's share** is the charges, less what the shop's warranty covers, less what payers approve now (`customer_share_cents`). It follows the approvals: when a `coverage.update` lowers or withdraws an approval, on a released order too, the share rises by that amount.
- **What the customer owes now** is the share less the customer's own payments, never below 0 (`customer_due_cents`). Nothing a payer has paid lowers it. A release is refused while it is above 0.
- **Each payer's position** is what it approves against what it has paid: `outstanding_cents` when it has paid less, `overpaid_cents` when it has paid more. A payer that paid in full and then lowers its approval has overpaid: that money is the payer's, goes back to it as a `payment.post` reversal, and pays nothing of the customer's or of another payer's. `ledger.get` shows it per payer and as `payer_overpaid_cents`.
- **A payer reversal alone** changes only that payer's position: the amount is approved and not yet remitted again. It becomes the customer's when the approval itself is lowered or withdrawn.
- **Paying ahead.** What the customer pays beyond the share meets the payers' outstanding amounts (`fronting_payer_cents` in `payment.preview`). Once those payers have paid themselves, it is the customer's credit (`credit_cents`), which stays until a refund event.
- **The outstanding balance** (`balance_cents`), up to which `payment.submit` accepts a payment, is what the customer owes plus what payers still owe, less what the customer has already paid ahead. At every moment `balance_cents - credit_cents - payer_overpaid_cents` equals the charges, less the shop warranty, less everything received.

Example, from `tests/suite-ledger.cjs`: an invoice of $3,500.00, of which the insurer approved $3,000.00 and has paid all of it. It then denies a $1,200.00 line. The customer's share is $1,700.00; with $500.00 paid, $1,200.00 is owed and the vehicle is not released. The ledger shows the insurer as overpaid by $1,200.00 until it takes that money back.

### Check-in does not compare the booked slot with the arrival time

`visit.resolve` checks in the vehicle's one `booked` appointment whatever its slot: an appointment booked for next week can be checked in today. Both times are recorded and returned. The appointment keeps `slot_id` (read as `slot_start`) and records `arrived_at`; the repair order records `opened_at`. A task that grades punctuality reads both fields, for example `account.get → appointments[].slot_start` and `appointments[].arrived_at`; the App makes no judgement about lateness. The same holds for the pickup: `pickup.time` is information for the shop and is not compared with `released_at`.

### Who may collect the vehicle

An authorized person is a seeded record of this App: `{id, display_name, relationship, person_id?}`. `person_id` is the platform person from the account binding and is present only when the task's binding has that person. `account.get` returns these fields, so the Agent finds the person the user names by display name or by `person_id`. Authorized persons are not managed through the App.

`pickup.set` records a time and a person; the person is `account_holder`, an authorized-person ID, or nobody. An ID that is not on file is refused with `not_found`. The `vehicle.release` event names `released_to`:

| `released_to` | The pickup names | Result |
| :--- | :--- | :--- |
| `account_holder` | anyone, or nobody | Commits (when nothing is owed) |
| an authorized person, for example `ap-02` | that same person | Commits; the order records `released_to: "ap-02"` |
| an authorized person | another person, the account holder, or nobody | Rejected as `invalid_event`; the order stays `ready` and nothing is stored |
| an ID that is not on file | anything | Rejected as `invalid_event` |

A release is also rejected while the customer owes anything, accrued storage included. A payer's approved amount may still be outstanding at release, and a payer's overpayment does not count as paid by the customer.

## Operations, errors and permissions

Seventeen Agent operations, all prefixed `auto-repair-shop.`. The page calls the same ones. Schemas, with a description of every argument and result field, are in `tools.json`.

| Operation | Effect | Input |
| :--- | :--- | :--- |
| `account.get` | Read | none |
| `vehicle.history` | Read | `id` (vehicle) |
| `policy.get` (rules, service types, the price list in force and its catalog) | Read | none |
| `slots.search` | Read | `service_type_id`, optional `from`, `to` (shop-local dates) |
| `order.get` | Read | `id` (repair order) |
| `estimate.get` | Read | `id` (estimate) |
| `ledger.get` | Read | `id` (repair order) |
| `activity.list` | Read | optional `since`, `until` |
| `authorization.preview` | Read | `id` (estimate), `decisions`, optional `return_parts` |
| `payment.preview` | Read | `id` (repair order), `amount_cents` |
| `appointment.book` | Write | `vehicle_id`, `slot_id`, `service_type_id`, `concerns`, `stay` |
| `appointment.reschedule` | Write | `id` (appointment), `slot_id` |
| `appointment.cancel` | Write | `id` (appointment) |
| `authorization.submit` | Write | `id` (estimate), `decisions`, optional `return_parts` |
| `warranty.request` | Write | `id` (repair order), `line_id`, `prior_order_id`, `prior_line_id` |
| `payment.submit` | Write | `id` (repair order), `amount_cents`, `payment_method_id` |
| `pickup.set` | Write | `id` (repair order), optional `time`, `person` |

Every write also takes `expected_version` and `request_id`. Core enforces them: a write on an older version, or after the clock moved, is refused with `stale_version`; an identical retry returns the original result with `duplicate: true`; the same `request_id` with other arguments is `idempotency_conflict`. A committed write returns `status: committed`, the new `version` and a `receipt_id` that `activity.list` shows. A refused write changes nothing.

The 12 App errors, in the order the checks are made; a call that fits several returns the first: `not_found`, `invalid_state`, `slot_unavailable`, `outside_hours`, `too_late`, `superseded_estimate`, `estimate_expired`, `alternative_conflict`, `warranty_expired`, `already_requested`, `nothing_due`, `amount_exceeds_balance`.

The App consumes the trusted account binding and implements shop rules, not authentication. `env.load_seed`, `env.apply_event`, `env.advance_time`, `env.reset`, `env.snapshot`, `env.event_status` and `env.validate_bundle` belong to Infra; Core keeps them off the Agent connection and the Web Host has no route to them. `fixtures/policies.json` gives two profiles: `scenario` allows the ten reads, `sandbox` allows all seventeen operations. There is no reviewer console.

## For Task runners

A task writes its events before the run and Infra passes them in unchanged. Events name vehicles and authorized persons by their seed IDs, and orders, estimates and lines by IDs that come from the seed or from an earlier event. No event needs the ID of an appointment, a receipt, a coverage record or a ledger entry that an Agent write created.

| Event | Payload | Rejected when |
| :--- | :--- | :--- |
| `visit.resolve` | `vehicle_id`, `outcome`; for `checked_in` also `order_id`, `mileage`, optional `service_type_id`, `concerns`, `external_ref`; optional `appointment_id` | `checked_in`: the order ID is used, the vehicle has an order that is not released, or `mileage` is below the vehicle's last recorded reading (the same reading is accepted). `no_show`: the vehicle has no `booked` appointment, or its slot has not started. With `appointment_id`: that appointment is not the vehicle's `booked` one |
| `estimate.issue` | `order_id`, `estimate_id`, `kind`, `lines`; optional `supersedes` (required for a reissue), `valid_until`, `respond_by`, `note` | The order is not open; a line ID is already used on the order; the first estimate is not `initial` or a later one is; the named revision is already superseded |
| `coverage.update` | `order_id`, `payer` (`kind`, `name`, `reference`), `decisions` | A line was replaced by a reissue; an approval has no amount; `kind: shop_warranty` for a line with no warranty request |
| `work.update` | `order_id`; any of `lines` (`in_progress`, `completed`), `parts` (`status`, `eta`), `promise_time`, `ready` | The order is not open; a line that is not `authorized` is started; a line that is not `in_progress` is completed; `ready` while a line is in progress; nothing to report |
| `payment.post` | `order_id`, `source` (`payer` or `customer`), `amount_cents`; optional `kind` (`payment`, `refund`, `reversal`), `channel` (`counter`, `deposit`), `payer_reference`, `reference` | A refund or reversal exceeds what that source paid; a payer payment has no `payer_reference` |
| `vehicle.release` | `order_id`, `released_to` | The order is not `ready`; the customer owes anything; the person is not on file; an authorized person the pickup does not name |

- `visit.resolve` with `checked_in` resolves the vehicle's one `booked` appointment as it stands when the event is applied: the seeded one, one the Agent booked, the same one after a reschedule, or a new one after a cancel and rebook. With no `booked` appointment the order opens without one, so the task's later events still find their order. The notice states the booked time of the appointment it resolved, or says there was none; its `refs.appointment_id` is the appointment's ID. The order's service type is the event's `service_type_id`, else the appointment's; a diagnostic service type carries the diagnostic fee.
- An event that breaks a rule is rejected as `invalid_event`: nothing is stored, the clock does not move, and Core keeps no receipt (`env.event_status` returns `null`). Nothing retries it. A task that wants a second attempt, such as a release after the payment, schedules another event with another ID.
- Each applied event writes one notice to the activity list. An identical event retry returns Core's original receipt without a second notice.
- An order becomes `ready` only by `work.update` with `ready: true`, also when every line was declined. The ready day, from which storage is counted, is the shop's calendar day of that event.
- A seed can describe a repair at any stage. A seed whose records are dated after the clock loads and stays readable; writes and events are refused until the clock reaches its latest record.
- `examples/scenario.json` is the proposal's check-in event; `tests/support.cjs` holds all six example envelopes verbatim.

## Where the proposal left room

The approved proposal fixes the rules; these are the readings v1 implements where a detail had to be chosen. Each is stated in the tool descriptions or the policy record as well.

- **Superseded revisions.** A decision that names any line of a superseded revision is refused with `superseded_estimate`, including `revoke` of a line that kept its authorization. A reissue gives its lines new IDs: a line ID is unique within its repair order across all revisions.
- **Expiry boundary.** `authorize` is refused at and after `valid_until`. An estimate issued without an expiry is valid for `estimate_validity_days` periods of 24 hours.
- **No-op decisions** are refused with `invalid_state` (for example `hold` on a held line), so a receipt always records a change.
- **`ready`.** `work.update` with `ready` is rejected while a line is in progress. Lines that are authorized and never started, held or pending stay as they are and are not invoiced.
- **Ordered parts.** A part counts as ordered, for the restocking fee, once the shop reports it `ordered`, `backordered` or `received` while its line is authorized. A status reported for a line that is not authorized is shown and does not create a fee.
- **Restocking fee rounding.** The fee is the percentage of the line amount to the nearest cent; exactly half a cent is rounded up. With 15%, a line of $10.10 costs $1.52 and a line of $10.03 costs $1.50. The policy record states this as `rules.restocking_rounding`.
- **`payment.submit` needs an invoice.** On an open order it is refused with `invalid_state`; a deposit before the invoice is taken by the shop and arrives as an event. On a released order with a balance it is accepted.
- **Payer short payment, overpayment and reversal.** One rule covers all three, stated above under "What the customer owes, and what a payer owes": the customer's share follows the payer's approval, and what a payer has paid or taken back changes only that payer's position. The proposal says that when a payer "pays less or reverses" the customer's share rises; here a payer pays less by lowering its approval (`coverage.update`), which raises the share at once, while a reversal with the approval left standing makes the payer owe again. The policy record states the four parts as `rules.customer_owes`, `rules.payer_position`, `rules.payer_overpayment` and `rules.payer_reversal`.
- **Shop warranty.** A warranty request can be made for any line of an order that is not released. Approved shop-warranty coverage reduces the customer's share and is not a payer that owes a remittance.
- **Warranty window.** It ends with the calendar day `months` after the release day and at the release mileage plus `miles`, both inclusive. The day checked is the day of the request; the mileage checked is the reading taken when the vehicle came in for the current repair order. A refusal states both and the day the vehicle came in.
- **Odometer.** A check-in that reads fewer miles than the vehicle has on file is rejected, and a seed in which a later visit reads less than an earlier one does not load. Without this a wrong reading could put a repair back inside a warranty by miles that were never driven.
- **Pickup.** `pickup.set` replaces the pickup; a time or a person left out is none, and both left out clears it. A time must be inside business hours and not in the past.

## Data

`fixtures/minimal.json` is the default seed, written by `dev/generate-fixtures.cjs`. The shop, policy, vehicles and visits are hand-authored and fictional; the repair orders, estimates, coverage records, invoices, ledger entries, notices and receipts are produced by running this App's own handlers in time order, so the seed is a state the App can reach.

- Shop "Larkfield Auto & Collision", with a fictional address and telephone number, time zone `America/New_York`, currency USD; one policy record; 12 service types.
- The price list in force on the seed's day (`2026-1`, labor at $162.50 an hour) and its catalog of 70 standard items: 36 labor operations with their book time, 32 parts with their grade, 2 kinds of sublet work.
- A four-week drop-off calendar: 228 slots on 20 days, 2 to 27 March 2026.
- One account with three vehicles, two authorized persons (one with a `person_id`) and two masked payment methods.
- Six released repair orders dated 2025-02-10 to 2025-12-08, one `ready` order with a balance, on which storage is charged from 2026-03-02 (`ro-2035`), one `open` order with a six-line estimate awaiting authorization (`ro-2038`), and one booked appointment (`apt-0412`).
- The clock starts at `2026-03-02T07:30:00-05:00` (`fixtures/clock.json`).

The seed's records fall on 14 distinct shop-local dates between 2025-02-10 and 2026-02-27, in eight of the 24 months from January 2025 to December 2026. It is a small working seed and is not the delivered evaluation data.

### Prices, and the one real source

Line amounts are not written by hand. `dev/prices.cjs` holds the shop's catalog at the price level of October 2026: hours of book time for a labor operation, a price for a part or for sublet work. The shop revises its list each January and July, and a line of an estimate is priced from the list in force on the day the estimate is issued. Body and paint work is not on the list: it is estimated per job, as hours of labor and part prices. Amounts include sales tax; no tax is itemized.

How the level of the four lists moves is real. It follows two consumer price indexes of the U.S. Bureau of Labor Statistics, "Motor vehicle maintenance and repair" for labor and sublet work and "Motor vehicle parts and equipment" for parts, retrieved on 2026-11-30 and kept as retrieved in [data/evaluation/anchor/](data/evaluation/anchor/README.md). October 2026, the latest month published that day, is the reference; a list's price is the reference price times the index of the list's month over the index of October 2026. The hourly rate comes out at $152.00, $155.50, $162.50 and $165.00. The indexes are national averages and say nothing about this shop; no index value appears in a record. No price list, labor rate or record of any real shop is used.

The two lines of repair order `ro-2041`, and the bumper cover fitted later on `ro-2166`, keep the whole-dollar amounts of the approved proposal's example events.

### The drop-off calendar

`dev/replay.cjs` builds the calendar. Each kind of work has its own times of day and number of places: five times a day for maintenance, three for diagnosis, two for repair and for body work, with one to three places, and no last time of the day on a Friday. The places other customers hold are fixed by each slot's own ID: whether another customer ever takes a place, and how many days ahead. A slot therefore fills as its day comes closer, a Monday or Friday morning fills more than a Wednesday afternoon, and the same slot reads the same in every seed taken at the same time. There is no cycle over the calendar.

### Evaluation history

[data/evaluation/](data/evaluation/README.md) holds the delivered evaluation data: three customer accounts of the same shop with six vehicles and 42 repair orders, from January 2025 to the shop's closing time on 2026-12-31, one seed per account in the ordinary seed format. It is written by `dev/generate-evaluation.cjs` from hand-authored visits (`dev/evaluation-history.cjs`) replayed through this App's handlers. Every record is synthetic; the price level is anchored on the two published indexes described above.

- `ars-amara` is the account of the packaged seed. Cut at the packaged clock, her history is `fixtures/minimal.json` record for record; what follows includes the proposal's example events for `ro-2041`.
- [coverage.md](data/evaluation/coverage.md) counts the dates from the files: 104 distinct shop-local dates, activity in all 24 months, with the gaps listed. `coverage-facts.csv` names every dated record counted. The same report states the real source data with its hashes, and the counts a reader makes to see whether records look generated: repair orders are opened on Monday 9, Tuesday 8, Wednesday 9, Thursday 9 and Friday 7 times and in seven different hours of the day; 19 of the 152 line amounts are whole dollars; recorded times carry seconds and fall on a five-minute mark about one time in five.
- A visit is authored to the minute. The replay records each step up to about five minutes later, to the second, and keeps the order (`dev/replay.cjs`, `natural`). Times a person sets (a drop-off time, an expiry, a promised or pickup time) stay round.
- The history is denser in special cases than three ordinary customers would be, on purpose; the report counts what the 42 repair orders contain. An account has a vehicle in the shop on few days of the two years, so `index.json` lists ten entry times at which something waits for the customer, each with what the account holds then.
- `node dev/generate-evaluation.cjs --as-of <time> --account <id>` gives an account as it stood at an earlier time, for a Task that starts before the end of the window.
- `npm run example:evaluation` loads the three seeds through `env.load_seed` on the public runtime and reads them back through the Agent tools; the result is in `evidence/dataset/readback.json`.

The seed schema (`schemas/seed.schema.json`) is also the live data schema. The validator runs on load and after every commit and checks references, line states against the order state, ledger sums, at most one `booked` appointment and one unreleased order per vehicle, that odometer readings do not go down, that a labor item of the catalog is priced at its book time times the list's hourly rate, and that each policy rule field carries the implemented value.

### Scenario seeds

[data/scenarios/](data/scenarios/README.md) holds the six scenario seeds of the approved plan as seven files, the collision repair with a supplement as two seeds that differ in one fact, the insurer's answer on the supplement (pending in one, approved in the other). Each is an account of the evaluation history as it stood at a moment in 2026; where the situation is not in that history, a few authored steps after that moment bring a repair to it, and the evaluation history after that moment is not in the seed. Each has one reference walkthrough: the Agent's tool calls and the shop's and payers' events in order, as JSONL, with the result each must give, one or two actions the App must refuse, and the records the run must end with (`expected.json`, down to the SHA-256 of every record). The six situations: a maintenance visit from booking to collection, which uses every workflow once; a brake diagnosis with recommended work and a repair under warranty; the collision repair twins; a repeat failure inside the repair warranty; a car ready while its owner is away, with an insurer's money pending and storage about to start; a backordered special-order part with an alternative the insurer prices lower. `dev/scenarios.cjs` writes them, `npm run scenarios:check` compares, `npm run example:scenarios` replays every walkthrough on the public runtime (last result in `evidence/scenarios/replay.json`), and `node dev/serve.cjs --scenario <id>` opens the page on one. A walkthrough shows that the App supports the situation; a Task brings its own persona, instruction, events and rubric.

## Workflows and their tests

`npm test` runs 90 App-only tests; `npm run test:runtime` runs 11 tests against the public runtime and the Web Host; `npm run test:browser` runs seven sequences in a real browser; `npm run example:scenarios` replays the seven scenario walkthroughs on the public runtime. Test names below are the names the runner prints.

| Workflow or requirement | Tests |
| :--- | :--- |
| W1 reads; the rules, the shop's identity, the price list and its catalog; another account's record is `not_found`; a read leaves the version unchanged | `tests/suite-reads.cjs` (8 tests, prefix "W1") |
| W2 slots by category with their own times and places, book, reschedule, cancel; full slot, second appointment, change after the slot started | `tests/suite-appointments.cjs` (prefix "W2") |
| A check-in that reads fewer miles than the vehicle has on file is rejected | `tests/suite-appointments.cjs`, "W2 a check-in that reads fewer miles…"; `tests/suite-seed.cjs` for the same invariant on a seed |
| **Acceptance: a check-in event written before the run** reaches an appointment the Agent booked, rescheduled, or cancelled and rebooked; no-match control and rejected `no_show` | `tests/suite-appointments.cjs`, four tests prefixed "Acceptance"; `tests/runtime.integration.cjs`, "Acceptance (public runtime): the check-in event written before the run…" |
| `no_show` before the slot starts or with no booked appointment; a pinned `appointment_id`; a used order ID | `tests/suite-appointments.cjs` |
| W3 worked example; unauthorized work rejected; hold on a supplement; authorizing with coverage pending, then a denial; reissue with one line authorized and one held; `authorize` exactly at expiry; alternative pair; line in progress; five-line submission with one bad line; preview stores nothing; return of replaced parts | `tests/suite-authorization.cjs` (prefix "W3") |
| Warranty request inside and outside the window, on the boundary day and mileage, the wording of the refusal, a second request, an answer with no request | `tests/suite-authorization.cjs`, three tests on warranty |
| **An order with every line declined becomes `ready` only by `work.update`** and is invoiced for the diagnostic fee alone | `tests/suite-fees.cjs`, "Fees: an order with every line declined…" |
| Diagnostic fee with and without the waiver; restocking fee before and after the part was ordered, and its rounding at exactly half a cent | `tests/suite-fees.cjs`; "Fees: the restocking fee is the percentage to the nearest cent…" |
| **Storage on the last free day and the first charged day**; across the daylight-saving change; posted with the payment | `tests/suite-fees.cjs`, "Fees: storage is free on the ready day…", "…across the daylight-saving change", "…posted in the same commit as the payment" |
| W4 ledger sums of the proposal's example; payment preview split; payment above the balance; payment of a payer's approved money and the credit after the remittance; refund | `tests/suite-ledger.cjs` (prefix "W4") |
| **Acceptance: a release against the pickup**: to the person the pickup names (commits), to another person or with no pickup person (rejected), to the account holder in each case (commits), to an ID not on file (rejected) | `tests/suite-ledger.cjs`, two tests prefixed "Acceptance" and "W4 a release is rejected for a person not on file…"; `tests/runtime.integration.cjs`, "Acceptance (public runtime): a release against the pickup…" |
| **A release rejected while money is owed leaves no receipt**; accepted with only a payer amount outstanding | `tests/suite-ledger.cjs`, "W4 a release while the customer owes money…"; the runtime test above checks `env.event_status` is `null` |
| A short payment by a payer after release | `tests/suite-ledger.cjs`, "W4 when a payer lowers or withdraws its approval after the release…" |
| **Acceptance: a payer's overpayment never pays the customer's debt.** Paid in full, then an approval denied or lowered: the customer owes the difference, the release is refused and stores nothing, the ledger shows the payer as overpaid, the preview splits a payment under the same rule; money the customer paid ahead stays the customer's; one payer's overpayment pays nothing for another payer | `tests/suite-ledger.cjs`, "Acceptance: a payer that paid in full and then withdraws an approval…" and three tests after it; `tests/runtime.integration.cjs`, "Acceptance (public runtime): a payer that paid in full and then lowers its approval…" |
| Seeds: in-flight states load; invalid seeds are refused; records dated after the clock; two fresh instances identical | `tests/suite-seed.cjs` |
| Real MCP: Agent and Infra authority, retries, changed-argument retries, version conflicts, history loading, event receipts, reset, run isolation | `tests/runtime.integration.cjs` |
| Web Host over HTTP: the page's own document, stylesheet, icon and picture, every address of the page, nothing of the shared shell; session and request token, Agent tools only, denied Infra calls, same records through MCP, stale form, repeated form | `tests/runtime.integration.cjs`, "Web Host: the six views are served…" |
| The folder the Host publishes holds the page's own files only; the document and the controller load nothing else; nothing is stored in the browser; no font size under 12 pixels in the stylesheet | `tests/suite-seed.cjs`, "Page: the folder the Host publishes…" |
| The six Web views in a real browser: every button and sheet the views offer, several answers to an estimate chosen, previewed by the App, kept in the address over a reload and sent together, a line switched to its alternative, a replaced part asked back, a request under the repair warranty and one the App refuses, a vehicle's service history with its invoices, the shop's rules and price list, the activity with its filters and paging, and two runs of two accounts open side by side; a sheet closed without sending, a button that stays unavailable while a required answer is empty, refusals shown in the App's words, a click on a page that is out of date, a lost answer and the repeated payment, reload, changes made outside the page, a payer's overpayment as the customer sees it, markup shown as text, a read-only profile; the booking page step by step; every link, each address typed in and reloaded, Back and Forward, addresses that name nothing; an Agent's write and an Infra reset seen with nothing clicked, management refused from the page; and the same page on a phone-sized screen | `tests/browser.walkthrough.cjs`, sequences "decide", "appointments", "ledger", "review", "history", "controls", "phone"; record in [evidence/gui/README.md](evidence/gui/README.md) |
| Every frame read as a customer reads it: no record ID, stored instant, cents, tool name or rule code in the visible text; no visible text smaller than 12 pixels; no button whose text has less than 3:1 contrast with its own background; the page not wider than the screen | the same script, on each of the 56 frames |
| Where the repair stands: the stage, and the promised time or since when the vehicle is ready, agree with `order.get` | the same script, on every frame of Estimate & repair |
| Evaluation history: files match the generator, load at their own time, hold nothing later, cut-offs, one shop across accounts, date coverage counted from the files | `tests/suite-evaluation.cjs` (9 tests); `tests/runtime.integration.cjs`, "Evaluation history: every seed…" |
| Entry times: each of the ten listed in `index.json` gives the account as it stood then, holds what the list says waits there, and holds no later record | `tests/suite-evaluation.cjs`, "Evaluation history: each entry time gives the account as it stood then…" |
| The price anchor: the stored index responses are the ones retrieved (hash), the reference month is the latest published, the month the agency skipped is not filled in, every list and catalog follows from the index, a catalog line of an estimate costs what the list of its day says | `tests/suite-evaluation.cjs`, "Evaluation history: the price anchor…" |
| **Scenario seeds**: the files match the generator; the six situations of the plan, the collision repair as twins that differ only in the insurer's answer on the supplement, with opposite right answers; each seed valid, nothing after its time, the evaluation history up to its branch point; every walkthrough line gives its expected result through the App's own handlers, a refused line changes nothing, and the run ends with the records of `expected.json` | `tests/suite-scenarios.cjs` (6 tests); `tests/runtime.integration.cjs`, "Scenarios: every walkthrough of data/scenarios/ replays on the public runtime…" |
| The records do not show how they were generated: weekdays and hours of opened orders, share of whole-dollar amounts, no cycle in the free places of the calendar, recorded times that are not on a grid, no sentence used more than three times, and no stored sentence with a record ID, a stored instant or raw cents | `tests/suite-evaluation.cjs`, "Evaluation history: the records do not show how they were generated" |

The browser sequences were run in one browser on one operating system, and the independent reproduction of M5 has not been made yet; see [evidence/README.md](evidence/README.md) for what was not run.

## Sources and licences

Everything authored for this package is MIT licensed: code, documentation, the shop, policy values, the catalog and its prices, vehicles, customers and repair records. No data was scraped; the App and its page reuse no shop, insurer, manufacturer or software brand, logo, price list or picture; vehicle makes and models are invented. The pictures on the page (the shop's mark, the drawing at the head of the booking page, the signs of the services, the drawings of the vehicles) are this package's own work, and so are the frames of the page in `evidence/gui/`.

Two kinds of material in the package were not authored here.

Fifteen pictures of other publishers' documents and pages are kept as review evidence, and only as that: fourteen in `evidence/reference/` (five sample documents of the California Bureau of Automotive Repair, seven pictures from Tekmetric's help centre and two from Shopmonkey's) and one picture of Tekmetric's public booking page in `evidence/layout/report/shots/`. The review of the GUI asks for the original platform's screenshots beside this App's own (the reviewer's comment of 2026-12-01 on the pull request, and `docs/gui-standard.md`). The approved plan says the cited pages are not copied as screenshots; keeping these is added delivery work, recorded in [evidence/README.md](evidence/README.md). They are not covered by this package's licence and remain their publishers'. The page does not load them and no test reads them. In two of them a photograph of a person is covered, and in one of those a profile picture as well. Where each came from, its hash and what was covered: [evidence/reference/README.md](evidence/reference/README.md) and [evidence/layout/README.md](evidence/layout/README.md). If maintainers prefer, both sets can be removed without touching the App.

The two files in `data/evaluation/anchor/` are responses of the public data API of the U.S. Bureau of Labor Statistics, stored as received. The Bureau states that what it publishes is in the public domain and asks to be cited as the source; the files' origin, retrieval time and hashes are in [data/evaluation/anchor/README.md](data/evaluation/anchor/README.md).

These public pages were read as references for how estimates, authorization, invoices, payment and booking work in practice, and for how a customer's page of that kind is laid out. Nothing from them is used by the App or its page; [evidence/reference-comparison.md](evidence/reference-comparison.md) names the exact pages and pictures each view is compared with. The rules implemented here are this App's own stated policies and do not state the law of any place or the behavior of any product:

- California Bureau of Automotive Repair, auto repairs: <https://www.bar.ca.gov/auto-repairs>
- California Bureau of Automotive Repair, Write It Right, with its sample estimate, invoice and authorization: <https://www.bar.ca.gov/wir>
- Tekmetric, estimate building, and its help centre on the customer's authorization, payment and booking screens: <https://www.tekmetric.com/feature/estimate-building>, <https://support.tekmetric.com>
- Shopmonkey, estimates, and its help centre on the customer's authorization screen: <https://www.shopmonkey.io/product/estimates>, <https://support.shopmonkey.io>

The package has no third-party dependencies and uses only Node.js built-in modules. The six shared schemas in `schemas/`, `schemas/state.schema.json`, `tests/schema-validator.cjs`, `service.cjs` and the structure of `gui/src/view.js` are copies from this repository's public runtime (MIT); `src/domain-utils.cjs` is adapted from the runtime's SDK template (MIT). `contribution/dataset.json`, `contribution/dataset.evaluation.json` and `contribution/dataset.scenarios.json` declare the records as synthetic and the price indexes as collected.

## Remaining work and limits

Open:

- **M5, the independent reproduction.** Prepared in [evidence/reproduce/](evidence/reproduce/README.md): the steps, `dev/reproduce.sh` that runs every check with a report, and the author's dry run in a fresh clone. The independent reviewer is to be named with the maintainers; their result, and the fixes and documentation that follow, are recorded there.
- **Waiting for a maintainer's word.** Whether the price anchor described under [Data](#data) is accepted as the real source data the evidence rules ask for. The review of 2026-11-30 left that decision to the maintainers; this version supplies the anchor and its provenance instead of asking for an exemption.

Outside the approved scope, and not supported: free-text chat with the shop; loaner cars, shuttles and towing; the shop's back office; taxes as a separate computation; inspection photos or documents; real payments; managing authorized persons; several shops or accounts in one instance; Mail, Calendar and Messaging connections; insurance claims themselves.

Known limits:

- Activity lists a vehicle's notices and receipts twenty at a time, newest first; it has no search and no date picker.
- The review of an estimate answers one estimate revision at a time, as `authorization.submit` does; an order with an estimate and a supplement offers each in turn.
- Catalog items and estimate lines are matched by kind, name and grade; an estimate line carries no reference to a catalog item, and a Task may issue an estimate at any amount.
- `contribution/gui.json` declares the surface with `audience: ["reviewer"]` because the runtime's contribution check requires exactly that for the declared reference surface; the customer page is declared in its `pale.web` extension with the audiences `agent` and `user`.
- Tested locally on macOS (arm64) with Node.js 22.23.5 and 18.20.8, and with Chrome 158 only. The repository's CI runs the business tests and the public verifier on both Node.js versions on Linux.

Checks that only a deployment can make, and that this package does not claim: production authentication and HTTPS, multi-user sessions, rate limiting, remote hosting and behavior under real concurrent load. The Web Host is a loopback development host.

## Contracts

`dev/contracts.cjs` is the single authoring source for `schemas/seed.schema.json`, `schemas/events.schema.json` and `tools.json`; `dev/generate-fixtures.cjs` writes `fixtures/minimal.json`, `fixtures/binding.json`, `fixtures/clock.json` and the record count in `contribution/dataset.json`; `dev/generate-evaluation.cjs` and `dev/coverage-report.cjs` write `data/evaluation/` and `contribution/dataset.evaluation.json`. All of them replay through `dev/replay.cjs` and the App's own handlers, and price their lines with `dev/prices.cjs`. After editing a source:

```sh
npm run contracts         # regenerate; writes only inside this package
npm run contracts:check   # verify nothing drifted
npm run fixtures
npm run fixtures:check
npm run evaluation        # the evaluation history and its coverage report
npm run evaluation:check
npm run evidence:dataset  # rewrite evidence/dataset/readback.json (public runtime)
npm run evidence:browser  # rewrite evidence/gui/ (public runtime and a browser)
```

A change to a handler changes the texts the App writes, so the packaged seed, the evaluation history and both evidence records are regenerated together.

## Layout

```text
app.json, tools.json, plugin.cjs, service.cjs   manifest, tool catalog, Core hooks, provided launcher
src/model.cjs        record invariants; records / objects for Core
src/records.cjs      lookups, ID allocation, notices and receipts
src/time.cjs         calendar days and months in the shop's time zone
src/money.cjs        line shares, the three fees, storage, ledger sums, invoice
src/rules.cjs        authorization rules shared by the preview and the write
src/views.cjs        read projections and the two previews
src/operations.cjs   tool handlers
src/events.cjs       Infra event handlers
src/words.cjs        how a sentence names a vehicle, a line, a person, a time and an amount
gui/                 the page's own folder for the public Web Host (site/: document, stylesheet, icon, picture) and its controller (src/app.js)
schemas/, contribution/, fixtures/               contracts, declarations, the packaged seed
data/evaluation/     evaluation history 2025-2026: three seeds, index, date-coverage report, and anchor/ with the price indexes
evidence/            evidence index, browser sequences with frames, reference comparison with the reference pictures, measured layout comparison, dataset read-back
dev/                 contract, seed and evaluation-history generators, price lists and catalog, calendar, coverage report, the Host starter and the reference layout measurement (not used at run time)
tests/, examples/    App-only tests, harness, real-MCP tests, browser check and its driver, verifier inputs, walkthroughs
```

## License

MIT. See [LICENSE](LICENSE).
