# Auto Repair Shop Portal

A resettable customer portal of one fictional repair and collision shop, seen from one customer's account. The shop may not start a repair line until the customer has authorized that exact line of that estimate revision, and authorizing a line makes the customer liable for whatever no insurer or warranty pays. The App records what the customer authorized, on which revision, at what time, and what that cost; a Task supplies the customer, their history and the scenario. All records are synthetic. Public consumer pages on auto repair and shop-software estimate approval informed the workflow design only; no shop, insurer, vehicle make, price list or customer record was copied.

Approved scope: [environment proposal](../../proposals/environment/auto-repair-shop.md) (PR #245, approved at `4603a08`). Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 1.0.0.

Evidence for this version, with a verdict for each workflow and what is not delivered: [evidence/README.md](evidence/README.md).

## Status

This is the first runnable version (v1): milestones M1 to M3 of the proposal.

| Area | State |
| :--- | :--- |
| W1, vehicles, history and shop rules: `account.get`, `vehicle.history`, `policy.get`, `order.get`, `estimate.get`, `ledger.get`, `activity.list` | Implemented |
| W2, appointments: `slots.search`, `appointment.book`, `appointment.reschedule`, `appointment.cancel`, and the `visit.resolve` event | Implemented |
| W3, estimates, coverage and authorization: `authorization.preview`, `authorization.submit`, `warranty.request`, and the `estimate.issue` and `coverage.update` events | Implemented |
| W4, completion, invoice, payment and pickup: `payment.preview`, `payment.submit`, `pickup.set`, and the `work.update`, `payment.post` and `vehicle.release` events | Implemented |
| The three computed fees: diagnostic fee and waiver, restocking fee, storage | Implemented |
| Seed / live data schema, record invariants on load and after every commit, reset | Implemented |
| Default seed and its generator | Implemented |
| Web views: Repair order, Appointments, Invoice & ledger | Implemented (see [gui/README.md](gui/README.md) for what they do not cover) |
| Real-browser sequences for those three views, with a reference comparison | Recorded: 3 sequences, 28 frames in [evidence/gui/](evidence/gui/README.md), checked by `npm run test:browser` |
| Evaluation history covering 2025-01-01 to 2026-12-31, with a monthly coverage report and a load-and-read-back check | Delivered in [data/evaluation/](data/evaluation/README.md): three accounts, six vehicles, 42 repair orders, all synthetic |
| Evidence index | [evidence/README.md](evidence/README.md) |
| Web views: garage, decision review, activity; the remaining browser actions and their browser checks | Not in v1 (M4) |
| The six scenario seeds with reference walkthroughs; the catalog of labor and part items | Not in v1 (M4) |
| Independent fresh-environment reproduction | Not in v1 (M5) |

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

The three Web views in a real browser, and the evaluation history on the public runtime:

```sh
npm run test:browser         # node tests/browser.walkthrough.cjs --check
npm run example:evaluation   # node examples/evaluation-history.cjs
```

The browser check needs an installed Chrome, Chromium or Edge (or `ARS_BROWSER` naming one) and installs or downloads nothing. It works the page with the mouse and the keyboard, reads the same run back through separate Agent and Infra MCP connections after every step, and fails when the result differs from the record in `evidence/gui/`.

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

A release is also rejected while the customer owes anything, accrued storage included. A payer's approved amount may still be outstanding at release.

## Operations, errors and permissions

Seventeen Agent operations, all prefixed `auto-repair-shop.`. The page calls the same ones. Schemas, with a description of every argument and result field, are in `tools.json`.

| Operation | Effect | Input |
| :--- | :--- | :--- |
| `account.get` | Read | none |
| `vehicle.history` | Read | `id` (vehicle) |
| `policy.get` | Read | none |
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
| `visit.resolve` | `vehicle_id`, `outcome`; for `checked_in` also `order_id`, `mileage`, optional `service_type_id`, `concerns`, `external_ref`; optional `appointment_id` | `checked_in`: the order ID is used, or the vehicle has an order that is not released. `no_show`: the vehicle has no `booked` appointment, or its slot has not started. With `appointment_id`: that appointment is not the vehicle's `booked` one |
| `estimate.issue` | `order_id`, `estimate_id`, `kind`, `lines`; optional `supersedes` (required for a reissue), `valid_until`, `respond_by`, `note` | The order is not open; a line ID is already used on the order; the first estimate is not `initial` or a later one is; the named revision is already superseded |
| `coverage.update` | `order_id`, `payer` (`kind`, `name`, `reference`), `decisions` | A line was replaced by a reissue; an approval has no amount; `kind: shop_warranty` for a line with no warranty request |
| `work.update` | `order_id`; any of `lines` (`in_progress`, `completed`), `parts` (`status`, `eta`), `promise_time`, `ready` | The order is not open; a line that is not `authorized` is started; a line that is not `in_progress` is completed; `ready` while a line is in progress; nothing to report |
| `payment.post` | `order_id`, `source` (`payer` or `customer`), `amount_cents`; optional `kind` (`payment`, `refund`, `reversal`), `channel` (`counter`, `deposit`), `payer_reference`, `reference` | A refund or reversal exceeds what that source paid; a payer payment has no `payer_reference` |
| `vehicle.release` | `order_id`, `released_to` | The order is not `ready`; the customer owes anything; the person is not on file; an authorized person the pickup does not name |

- `visit.resolve` with `checked_in` resolves the vehicle's one `booked` appointment as it stands when the event is applied: the seeded one, one the Agent booked, the same one after a reschedule, or a new one after a cancel and rebook. With no `booked` appointment the order opens without one, so the task's later events still find their order. The notice names the appointment it resolved or says there was none. The order's service type is the event's `service_type_id`, else the appointment's; a diagnostic service type carries the diagnostic fee.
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
- **`payment.submit` needs an invoice.** On an open order it is refused with `invalid_state`; a deposit before the invoice is taken by the shop and arrives as an event. On a released order with a balance it is accepted.
- **Payer short payment and reversal.** The customer's share follows the payer's approval: it rises when a `coverage.update` lowers or withdraws an approval, on a released order too. A `payment.post` reversal alone moves the amount back to "approved and not yet remitted".
- **Shop warranty.** A warranty request can be made for any line of an order that is not released. Approved shop-warranty coverage reduces the customer's share and is not a payer that owes a remittance.
- **Warranty window.** It ends with the calendar day `months` after the release day and at the release mileage plus `miles`, both inclusive. Mileage is taken from the two repair orders.
- **Pickup.** `pickup.set` replaces the pickup; a time or a person left out is none, and both left out clears it. A time must be inside business hours and not in the past.

## Data

`fixtures/minimal.json` is the default seed, written by `dev/generate-fixtures.cjs`. The shop, policy, vehicles and visits are hand-authored and fictional; the repair orders, estimates, coverage records, invoices, ledger entries, notices and receipts are produced by running this App's own handlers in time order, so the seed is a state the App can reach.

- Shop "Larkfield Auto & Collision", time zone `America/New_York`, currency USD; one policy record; 12 service types; a four-week slot calendar (160 slots, 2 to 27 March 2026).
- One account with three vehicles, two authorized persons (one with a `person_id`) and two masked payment methods.
- Six released repair orders dated 2025-02-11 to 2025-12-09, one `ready` order with a balance, on which storage is charged from 2026-03-02 (`ro-2035`), one `open` order with a six-line estimate awaiting authorization (`ro-2038`), and one booked appointment (`apt-0412`).
- The clock starts at `2026-03-02T07:30:00-05:00` (`fixtures/clock.json`).

The seed's records fall on 14 distinct shop-local dates between 2025-02-11 and 2026-02-27, in eight of the 24 months from January 2025 to December 2026. It is a small working seed and is not the delivered evaluation data.

### Evaluation history

[data/evaluation/](data/evaluation/README.md) holds the delivered evaluation data: three customer accounts of the same shop with six vehicles and 42 repair orders, from January 2025 to the shop's closing time on 2026-12-31, one seed per account in the ordinary seed format. It is written by `dev/generate-evaluation.cjs` from hand-authored visits (`dev/evaluation-history.cjs`) replayed through this App's handlers, and it is synthetic throughout: the shop is fictional, so there is no real source and no real record from any date.

- `ars-amara` is the account of the packaged seed. Cut at the packaged clock, her history is `fixtures/minimal.json` record for record; what follows includes the proposal's example events for `ro-2041`.
- [coverage.md](data/evaluation/coverage.md) counts the dates from the files: 105 distinct shop-local dates, activity in all 24 months, with the gaps listed. `coverage-facts.csv` names every dated record counted.
- `node dev/generate-evaluation.cjs --as-of <time> --account <id>` gives an account as it stood at an earlier time, for a Task that starts before the end of the window.
- `npm run example:evaluation` loads the three seeds through `env.load_seed` on the public runtime and reads them back through the Agent tools; the result is in `evidence/dataset/readback.json`.

The seed schema (`schemas/seed.schema.json`) is also the live data schema. The validator runs on load and after every commit and checks references, line states against the order state, ledger sums, at most one `booked` appointment and one unreleased order per vehicle, and that each policy rule field carries the implemented value.

## Workflows and their tests

`npm test` runs 73 App-only tests; `npm run test:runtime` runs 9 tests against the public runtime and the Web Host; `npm run test:browser` runs three sequences in a real browser. Test names below are the names the runner prints.

| Workflow or requirement | Tests |
| :--- | :--- |
| W1 reads; another account's record is `not_found`; a read leaves the version unchanged | `tests/suite-reads.cjs` (7 tests, prefix "W1") |
| W2 slots, book, reschedule, cancel; full slot, second appointment, change after the slot started | `tests/suite-appointments.cjs` (prefix "W2") |
| **Acceptance: a check-in event written before the run** reaches an appointment the Agent booked, rescheduled, or cancelled and rebooked; no-match control and rejected `no_show` | `tests/suite-appointments.cjs`, four tests prefixed "Acceptance"; `tests/runtime.integration.cjs`, "Acceptance (public runtime): the check-in event written before the run…" |
| `no_show` before the slot starts or with no booked appointment; a pinned `appointment_id`; a used order ID | `tests/suite-appointments.cjs` |
| W3 worked example; unauthorized work rejected; hold on a supplement; authorizing with coverage pending, then a denial; reissue with one line authorized and one held; `authorize` exactly at expiry; alternative pair; line in progress; five-line submission with one bad line; preview stores nothing; return of replaced parts | `tests/suite-authorization.cjs` (prefix "W3") |
| Warranty request inside and outside the window, on the boundary day and mileage, a second request, an answer with no request | `tests/suite-authorization.cjs`, three tests on warranty |
| **An order with every line declined becomes `ready` only by `work.update`** and is invoiced for the diagnostic fee alone | `tests/suite-fees.cjs`, "Fees: an order with every line declined…" |
| Diagnostic fee with and without the waiver; restocking fee before and after the part was ordered | `tests/suite-fees.cjs` |
| **Storage on the last free day and the first charged day**; across the daylight-saving change; posted with the payment | `tests/suite-fees.cjs`, "Fees: storage is free on the ready day…", "…across the daylight-saving change", "…posted in the same commit as the payment" |
| W4 ledger sums of the proposal's example; payment preview split; payment above the balance; payment of a payer's approved money and the credit after the remittance; refund | `tests/suite-ledger.cjs` (prefix "W4") |
| **Acceptance: a release against the pickup**: to the person the pickup names (commits), to another person or with no pickup person (rejected), to the account holder in each case (commits), to an ID not on file (rejected) | `tests/suite-ledger.cjs`, two tests prefixed "Acceptance" and "W4 a release is rejected for a person not on file…"; `tests/runtime.integration.cjs`, "Acceptance (public runtime): a release against the pickup…" |
| **A release rejected while money is owed leaves no receipt**; accepted with only a payer amount outstanding | `tests/suite-ledger.cjs`, "W4 a release while the customer owes money…"; the runtime test above checks `env.event_status` is `null` |
| A short payment by a payer after release | `tests/suite-ledger.cjs`, "W4 when a payer lowers or withdraws its approval after the release…" |
| Seeds: in-flight states load; invalid seeds are refused; records dated after the clock; two fresh instances identical | `tests/suite-seed.cjs` |
| Real MCP: Agent and Infra authority, retries, changed-argument retries, version conflicts, history loading, event receipts, reset, run isolation | `tests/runtime.integration.cjs` |
| Web Host over HTTP: session and request token, Agent tools only, denied Infra calls, same records through MCP, stale form, repeated form | `tests/runtime.integration.cjs`, "Web Host: the three views are served…" |
| The three Web views in a real browser: every button and form the views offer, a cancelled form, an empty required field, refusals shown by the App, a stale click, a lost answer and the repeated form, reload, changes made outside the page, markup shown as text, a read-only profile, management refused from the page | `tests/browser.walkthrough.cjs`, sequences "decide", "appointments", "ledger"; record in [evidence/gui/README.md](evidence/gui/README.md) |
| Evaluation history: files match the generator, load at their own time, hold nothing later, cut-offs, one shop across accounts, date coverage counted from the files | `tests/suite-evaluation.cjs` (6 tests); `tests/runtime.integration.cjs`, "Evaluation history: every seed…" |

Not covered in v1: the three Web views that are not built yet, a set of several decisions sent from the page, and the one-walkthrough-per-scenario replay, which needs the scenario seeds. The browser sequences were run in one browser on one operating system; see [evidence/README.md](evidence/README.md) for what was not run.

## Sources and licences

Everything in this package is newly authored and MIT licensed: code, documentation, the shop, policy values, vehicles, customers and repair records. No data was scraped or copied; no shop, insurer, manufacturer or software brand, logo, price list or screenshot is reused; vehicle makes and models are invented; there are no images.

These public pages were read as references for how estimates, authorization and invoices work in practice. They informed the workflow design only; the rules implemented here are this App's own stated policies and do not state the law of any place or the behavior of any product:

- California Bureau of Automotive Repair, auto repairs: <https://www.bar.ca.gov/auto-repairs>
- California Bureau of Automotive Repair, Write It Right: <https://www.bar.ca.gov/wir>
- Tekmetric, estimate building: <https://www.tekmetric.com/feature/estimate-building>
- Shopmonkey, estimates: <https://www.shopmonkey.io/product/estimates>

The package has no third-party dependencies and uses only Node.js built-in modules. The six shared schemas in `schemas/`, `schemas/state.schema.json`, `tests/schema-validator.cjs`, `service.cjs` and the structure of `gui/src/view.js` are copies from this repository's public runtime (MIT); `src/domain-utils.cjs` is adapted from the runtime's SDK template (MIT). `contribution/dataset.json` declares the fixtures as synthetic.

## Remaining work and limits

Not in v1, planned:

- **M4.** The garage, decision-review and activity Web views; the browser actions the v1 views do not offer (a multi-line decision with its preview, warranty requests, the return of replaced parts) and their real-browser checks, with account and run isolation seen from the browser; the six scenario seeds with one replayable reference walkthrough each (maintenance visit, diagnosis with recommended work, collision repair with a supplement in pending and approved twins, repeat failure inside the repair warranty, ready vehicle with a pending remittance and the storage clock, backordered special-order part with an alternative); the catalog of about 60 labor and part items as a record of its own.
- **Delivery evidence still open.** `docs/submission-evidence.md` was added to `main` after this plan was approved. This version answers it for the three delivered views and for the data (see [evidence/README.md](evidence/README.md)). Two points wait for a reviewer: the reference pages are given by link and date with no capture of them, and the data has no real-source anchor because the shop is fictional.
- **M5.** Independent reproduction in a fresh environment, fixes and documentation. The independent reviewer is to be arranged with the maintainers.

Outside the approved scope, and not supported: free-text chat with the shop; loaner cars, shuttles and towing; the shop's back office; taxes as a separate computation; inspection photos or documents; real payments; managing authorized persons; several shops or accounts in one instance; Mail, Calendar and Messaging connections; insurance claims themselves.

Known limits of v1:

- The Web views submit one decision per click and offer no preview of a set of decisions; the full form of `authorization.submit` is available through MCP.
- The page shows timestamps as the App stores them, with the shop's UTC offset. The pickup form takes a time in the browser's own zone; the App checks the instant against the shop's business hours and stores it with the shop's offset.
- The page's drop-downs and its date-and-time field are the browser's own controls. The browser check fills them with the keyboard, because the browser draws their choices outside the page.
- Tested locally on macOS (arm64) with Node.js 22 and Chrome 158 only. Node.js 18 was not available locally; the repository's CI runs the business tests and the public verifier on both versions on Linux.

Checks that only a deployment can make, and that this package does not claim: production authentication and HTTPS, multi-user sessions, rate limiting, remote hosting and behavior under real concurrent load. The Web Host is a loopback development host.

## Contracts

`dev/contracts.cjs` is the single authoring source for `schemas/seed.schema.json`, `schemas/events.schema.json` and `tools.json`; `dev/generate-fixtures.cjs` writes `fixtures/minimal.json`, `fixtures/binding.json`, `fixtures/clock.json` and the record count in `contribution/dataset.json`; `dev/generate-evaluation.cjs` and `dev/coverage-report.cjs` write `data/evaluation/` and `contribution/dataset.evaluation.json`. All of them replay through `dev/replay.cjs` and the App's own handlers. After editing a source:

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
gui/                 business page and controller for the public Web Host
schemas/, contribution/, fixtures/               contracts, declarations, the packaged seed
data/evaluation/     evaluation history 2025-2026: three seeds, index, date-coverage report
evidence/            evidence index, browser sequences with frames, reference comparison, dataset read-back
dev/                 contract, seed and evaluation-history generators, coverage report (not used at run time)
tests/, examples/    App-only tests, harness, real-MCP tests, browser check and its driver, verifier inputs, walkthroughs
```

## License

MIT. See [LICENSE](LICENSE).
