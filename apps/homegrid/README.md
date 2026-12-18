# Homegrid

Homegrid is a resettable utility and home-internet account App for Personal Agents' Last Exam. A person can start, stop and transfer electricity, water and internet; book and move installation windows; borrow a temporary hotspot; and return equipment. They can also follow outages and water advisories, and pay bills or arrange a payment plan. Every order, appointment, shipment, advisory version, bill line and notification is kept as a record with its virtual time, so graders can check what happened and what the agent saw.

Approved proposal: [`proposals/environment/homegrid-utilities-internet.md`](../../proposals/environment/homegrid-utilities-internet.md) (PR #170). Where the delivery differs from the proposal text because review asked for it, see [Scope against the proposal](#scope-against-the-proposal). Delivery evidence index (reference and implementation screenshots per workflow): [`evidence/README.md`](evidence/README.md); dataset coverage: [`evidence/coverage.md`](evidence/coverage.md).

## Run it

Node.js 18 or newer; no packages to install.

```sh
# App-only business tests and the walkthrough (no runtime needed)
cd apps/homegrid
npm test
npm run example

# Regenerate, or check for drift in, the generated contracts, fixtures and coverage report
npm run build
npm run coverage
npm run check

# From the repository root: real MCP verification with the public runtime
npm run app:verify -- --app apps/homegrid --output .artifacts/homegrid.json

# Runtime and Mail integration through real MCP processes (needs the full checkout)
cd apps/homegrid && npm run integration
```

`npm run integration` runs `tests/runtime.integration.cjs` and then `examples/mail-integration/run.cjs`. The first checks five things through real MCP processes:
- a repeated `request_id` returns the original orders;
- a write after an event gets `stale_version`;
- `env.advance_time` changes no data, yet a held notice and a due order read correctly afterwards;
- two resets are byte-identical;
- every scenario pack loads with `env.load_seed`, and its bills from January 2025 and its outages read back through the Agent's tools.

The second covers four delivery cases, all from the proposal: a boil-water notice delivered to Mail during quiet hours, a duplicate republish, an ungranted recipient, and a quiet-hour release after `env.advance_time`.

## Web site

Homegrid has a business web site served by the shared Web Host (`runtime/web/server.cjs`). `contribution/gui.json` declares the `pale.web` extension with `root: gui` and `spa: true`, so every page has a real URL and reload, Back/Forward and direct links return the same page. `gui/index.html` is the page, `gui/src/app.js` the controller (it imports the modules in `gui/src/`), `gui/src/style.css` the stylesheet, `gui/img/` the icons and logo (Homegrid's own graphics; no provider logo or name), and `gui/assets/` the real photographs with their source, author, licence and changes in [`gui/assets/CREDITS.md`](gui/assets/CREDITS.md) and `credits.json` (shown at `/credits`, linked from the footer). From the repository root:

```sh
node runtime/web/server.cjs --app homegrid --registry <registry listing apps/homegrid> --run web-demo --profile sandbox
```

Homegrid is a fictional utility and internet provider: every account, person and address is invented, and no payment is processed or delivered anywhere. Its public data is real: bills are priced at published residential rates, and electricity outages and boil water advisories are real records moved to the fictional streets (see Data). The pages do not say so, as a real provider's site would not; this README is where it is stated.

It is laid out like a utility's customer site (the PG&E pages compared in [`evidence/layout/`](evidence/layout/)): a utility bar (search, Outages, phone, Refresh), the logo and main navigation, an account button, breadcrumbs, and a four-column footer. One page per workflow:

| Route | Page |
| :--- | :--- |
| `/` | Account home: greeting and service address, alerts, Amount due (Pay bill, autopay) beside Your services, 12-month electricity chart, four shortcuts, latest notices |
| `/billing` | Billing & payment history: amount due, latest bill by line, payment plans, one history of bills and payments newest first (All / Bills / Payments, 12 then all) |
| `/billing/bills/<bill>` | A bill (`bills.get`): account summary, amount due, 13-month usage charts like a paper bill, charges by service |
| `/billing/pay` | Pay bill: a centred form (amount in dollars, saved method by name); `?paid=<payment>` is the confirmation |
| `/usage` | Electricity or water, 12 or 24 months, usage or cost (`?service=&months=&view=`), each month beside the same month a year earlier, monthly table |
| `/services` | Start, stop or move service: three request cards, then your services (connection test, report a problem, stop, plans), open orders, equipment (arrange a return) and history |
| `/services/move`, `/start`, `/stop`, `/hotspot` | A guided request with steps on the left: what you will need, the request (`premises.search` for the address), the review of `orders.preview`, the confirmation |
| `/services/orders/<order>` | An order: details, history, installation windows from `appointments.slots` (book, change, cancel), change a date, cancel the order (each destructive action asks first) |
| `/outages` | Outage center: status by address, safety notice, current situation, a photograph of a line crew beside the latest outage, three cards (current outages, water advisories, restoration and credits), outage history and a map of the service area drawn from `premises.search` |
| `/outages/report` | Report an outage |
| `/notices`, `/notices/<notice>` | Inbox, unread first, filtered by type, Mark as read |
| `/account` | Profile & alerts: addresses, payment methods, autopay, alert preferences (only changed settings are sent), address lookup |
| `/search?q=` | Bills, notices and pages matching the header search |
| `/credits` | Photo credits, from `gui/assets/credits.json` |

Every page reads the account from the Agent MCP tools when it opens; nothing business-related is kept in the browser (half-filled forms are kept per tab in `sessionStorage` so a reload keeps them). Writes carry the version the page loaded with and a request ID that is reused on retry, so a page opened before an event or another write gets `stale_version`, keeps the form and asks for Refresh. Calendar dates are shown as written, and times in the account's time zone.

`npm run gui` (`tests/gui.browser.cjs`, which needs Playwright at the repository root) drives every page in Chromium: each write is checked in MCP state through an Infra snapshot, with the invalid and stale cases; it follows every internal link on every page, checks reload, Back/Forward and a direct link, a 390 px layout, and fails on any console error or failed request. It writes a numbered screenshot per step to `.artifacts/web/homegrid/` (or the directory given as its argument).

## Package boundary

Business tests and the example run from this folder with only the package. MCP verification needs the pinned public runtime (runtime 1.6.0, Core API 1.2.0). The package carries a byte-identical copy of Mail's wire schema (`schemas/mail-router-message.schema.json`) for its `messaging.publishes` declaration. Mail 1.3.0 and Messaging are needed only for the integration example, where Mail is a scenario recipient in the run assembly. Mail is not listed in `app.json` dependencies. No external service is used.

## Workflows

| Workflow | Agent tools | What it covers |
| :--- | :--- | :--- |
| 1. Account, services and plans | `account.get`, `premises.search`, `services.list`, `plans.list` | Premises with internet technology and self-install, services and their status, plans and tariffs |
| 2. Start, stop and transfer | `orders.list`, `orders.preview`, `orders.create`, `orders.reschedule`, `orders.cancel` | Business-day lead times with a holiday calendar, transfers with gap and overlap warnings, deposits, order tokens checked by recomputation, temporary hotspots from limited stock |
| 3. Appointments, activation, equipment | `appointments.slots/book/reschedule/cancel`, `connection.run_test`, `equipment.list`, `equipment.schedule_return` | Windows with capacity, the 24 h fee boundary, missed visits, activation, tests computed from state, gateway and hotspot returns |
| 4. Outages and advisories | `outages.list`, `outages.report`, `advisories.list` | Outage versions with restoration estimates, linked or investigating reports, advisory chains (`issue`, `update`, `lift`) with derived status |
| 5. Bills and payments | `bills.list/get`, `payments.list`, `payments.make`, `autopay.set`, `arrangements.request` | Bills computed from usage, credits and fees, pending and settled payments, autopay, payment plans |
| 6. Notifications | `preferences.get/update`, `notifications.list/acknowledge` | Trigger keys, quiet-hour holds released by the clock, health advisories, Mail delivery |

All tool names carry the `homegrid.` prefix: 15 reads and 14 writes. Every read returns `as_of`. Infra-only operations (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, `env.advance_time`) are not available to the Agent.

## Events

The task chooses the content and timing of every event; Homegrid only defines its effect.

| Operation | Effect |
| :--- | :--- |
| `field.technician_update` | Appointment moves `booked → technician_en_route → arrived → completed`, or to `no_access` or `missed_by_provider` (a $20.00 credit, and hotspot loans at the premise become free) |
| `field.activation_result` | `activated` makes the internet service active and its order effective; `failed` sets `install_failed` and the order stays open |
| `logistics.shipment_update` | Equipment `shipped`, `delivered` or `returned_received` (the return counts at the event's `at`) |
| `grid.outage_updated` | Outage `started`, `etr_updated` or `restored`; open reports at the premises are linked |
| `water.advisory_published` | Advisory `issue`, `update` or `lift` added to its version chain |
| `billing.cycle_closed` | Homegrid computes the bill from usage and its own records, and schedules autopay |
| `payment.settled` | A pending payment `settled` or `returned` (a $15.00 fee) |
| `notification.delivery_recorded` | Messaging outcome for one notification, generated by Infra |

Events may name objects the agent will create by their deterministic IDs:
- `sv-<premise_id>-<type>`;
- `or-<premise_id>-<type>-<n>`;
- `ap-<order_id>-<n>`;
- `eq-<order_id>`;
- `py-<account>-<n>`;
- `py-auto-<bill_id>`.

Events may also use a selector that matches at most one object: `{premise_id, service_type}`, `{premise_id, kind}` or `{oldest_pending: true}`. An event for something already cancelled or finished, or a selector that matches nothing, commits as a no-op. Its reason is kept in `ignored_events`.

## Time

Homegrid has no timers and no clock event. Infra moves time with an event's `at` or with `env.advance_time`, which runs no App code. Statuses that fall due with time are therefore derived from `ctx.virtual_now` wherever they are read or written, including by the outbound adapter (`src/derive.cjs`):
- an order becoming effective;
- an equipment return falling due;
- an advisory's status;
- a bill becoming past due;
- autopay becoming pending or skipped;
- an arrangement defaulting;
- a held notification's release.

Reads derive them on a copy and change nothing. Each write or event first stores them, stamped with the time each fell due, so the stored result does not depend on when it is stored. Fees that depend on a deadline are added when the next bill is computed.

## Mail delivery

`src/publisher.cjs` reads notifications that are `pending_delivery` at the current virtual time from an Infra snapshot. It builds Mail's `channel.email` message (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) with title, body and `time` frozen on the notification, so a retry sends identical bytes. The message's `source_object` names the order, appointment, outage, advisory, bill or payment behind it. It is published with `request_id` equal to the notification ID (for example `n-adv-bw7-1-sam`, derived from the trigger key). Infra then records the outcome with `notification.delivery_recorded`.

## Scenario packs

Each pack in `examples/packs/<name>/` has a `seed.json`, `binding.json` and `clock.json` that a task can load, and an `events.json` with events in time order. The tests load every pack and replay all its events. The packs share one world: two fictional towns, Fairmont (`America/New_York`) and Wexley (`America/Chicago`), with four utility areas and 60 premises.

| Pack | Contents |
| :--- | :--- |
| `move-remote-worker` | Mon 2026-11-02 09:00 CST. A remote worker mid-move in Wexley (#9-shaped): at 41 Elm Ave since January 2025 (the first two bills paid by hand, then autopay), a transfer ordered on Oct 30 from the cable premise to a self-install premise for Fri Nov 6, the kit not yet shipped, the old gateway to return. Events: kit shipped and delivered, activation, a 27-hour outage (a $3.33 credit), the gateway returned, the first bill at the new address |
| `boil-water-infant` | Tue 2026-10-06 18:00 CDT. A family with an infant in Riverside (#115-shaped): quiet hours at night with the health bypass switched off, an earlier boil-water advisory issued and lifted in May 2026, bills since January 2025 and the September bill open. Events: a boil-water advisory issued at 02:10, widened to a second area, a planned shutoff, then the lift |
| `tight-month` | Wed 2026-12-09 09:00 CST. A household behind on bills: 23 months of bills and payments (2025 on time, then a hard 2026), two returned payments, one completed payment plan, the October bill past due and a late fee on the open November one. Events: a settlement for anything the agent pays, and the December cycle |

## Data

`scripts/generate-fixtures.cjs` writes every fixture and pack deterministically from a fixed seed; `npm run check` fails if a regenerated file differs. The account history in each seed is produced by running Homegrid's own event and write handlers in time order, so every seeded order, bill, payment, report, arrangement and notification is one the App itself computes, and the tests recompute each bill's usage lines from the catalog. Each account's history runs from January 2025 to its `virtual_now` in 2026, inside the task timeline:
- **Moving in (January 2025):** start orders for electricity and water, an internet order with a booked technician window, the visit, activation and a first connection test.
- **Monthly bills:** usage that varies by season (electricity peaks in winter and summer, water in summer), priced at the real published rates in effect for each period: an electric utility's residential tiered schedule (tier 1 up to the area's baseline quantity, tier 2 above it; the daily minimum until 2026-02-28, then the daily base services charge; the climate credit in the bill cycles the schedule names), every revision from 2025-01-01 to 2026-12-17, and a water district's single-family schedule (monthly service charge and three flow tiers), fiscal years from 2024-07-01. Each seed carries these revisions as its `rates` list (`RATE_RECORDS` in `src/catalog.cjs`); billing and `plans.list` read them from there. Payments are made 2–9 days before the due date at varied times, or settle by autopay the day after it.
- **Real outages and advisories:** every electricity outage is a real record placed on the fictional streets, with its times, restoration estimates and cause as published: shutoff circuits from the utility's post-event tables (2025–2026), county outage episodes from ORNL EAGLE-I (2025), and outages from the utility's public outage map feed (collected 2026-12-18), which also fill the months no retrievable source covers, moved there and labelled so. Outages on neighbouring streets fill the outage map without notifying the account; the account's own outages notify it and some are reported by the customer. Boil water advisories are real issue-and-rescission pairs from a state health department's releases. Internet outages and planned water shutoffs stay synthetic: the provider shows internet status only to signed-in customers, and shutoffs go only to the premises affected. `scripts/real-extract.cjs` reads the raw files (kept on the contributor's machine) into `data/real/`; labels, sources and the real-data report are in [`evidence/data/`](evidence/data/).
- **Notices:** the customer reads waiting notices when they sign in to pay (or, on autopay, most months), so only recent ones are unread.

The data are declared in `contribution/dataset.json` (the core fixture, `homegrid-minimal`) and `examples/packs/dataset.json` (the three packs, `homegrid-scenario-packs`), with each seed's record count and `virtual_now`; `contribution/dataset.json` lists the six collected sources. Towns, addresses, people, fees and the account's own records are synthetic. `scripts/coverage.cjs` (`npm run coverage`) counts the records actually loaded (seed schema and `validateSeed` with each seed's binding and `virtual_now`), each by its represented date in `America/Chicago`, and writes [`evidence/coverage.md`](evidence/coverage.md) and `evidence/coverage.json`: file hashes, per-month records and distinct dates per seed, the global deduplicated count, the dates outside the billing cycle, gaps and representative records. `npm run check` fails if the report is stale.

## Scope against the proposal

The proposal file is unchanged since approval; these differences were asked for in review on #170:
- **Web page:** the proposal scoped the first version as MCP only. A GUI is now required of every Environment in the track (review, 2026-11-24), so Homegrid has the business web site described above. No business tool or schema changed for it.
- **15 reads, not 14:** `homegrid.premises.search` was added at review (see Implementation notes).
- **History from 2025-01-01:** the proposal planned about 14 months of history. Review set the history window to 2025-01-01 onward (2026-11-24), so every seed starts in January 2025.
- **Dates inside the 2026 task timeline:** the proposal's worked examples are dated January 2027. Review asked for the Environment's present to sit inside 2026 (2026-11-29), so the core examples were moved 35 days earlier, keeping each weekday: the present is Tue 2026-12-08 10:00 EST (was Tue Jan 12, 2027), the move is Fri Dec 11 (was Fri Jan 15), the first free Linden window is Tue Dec 15 08–12 (was Tue Jan 19), and the rebooked visit is Wed Dec 16. Billing follows month ends instead: the first Linden bill closes Dec 31 (was Jan 31) and is due Jan 21, 2027. December has no Monday holiday where the proposal had Mon Jan 18, so the Linden windows on Mon Dec 14 are full instead, and the earliest window is still the Tuesday; Christmas (Fri Dec 25) is the holiday the tests use. Because that first bill now has 16 days of internet in a 31-day December (was 12), its amounts changed to $131.68 (was $123.94). Since the bills are priced at the real rates (review, 2026-12-08), that bill is $234.97, with a three-part plan of $78.32, $78.32 and $78.33 and a $3.52 late fee. The packs moved to October–December 2026 in the same way; the move-remote-worker outage credit is $3.33 for a 30-day November (was $3.23 for March), and tight-month has 23 bills (was 26).

## Implementation notes

Where the approved plan left a detail open, or review asked for a change:
- **`homegrid.premises.search`** was added at review (lookup by address), so there are 15 reads instead of 14.
- **Appointments in `orders.list`:** each order carries its installation appointments, so a booked window is readable without a separate tool.
- **Fee boundary:** a change exactly 24 h before the window starts is inside the fee window. For a Tue 08–12 window, a change at Mon 08:00 costs $25.00, and one at Mon 07:59 is free.
- **Stop dates:** a stop preview without a `date` returns `invalid_date`.
- **Preference changes are partial:** in `preferences.update`, `quiet_hours`, `types.<type>` and `health` have no required inner fields, so a form can change one setting. Per-type changes merge into the current setting, and quiet hours must give both times (`invalid_preferences`).
- **Technician lead time:** for an existing order, 3 business days count from when the order was placed, not from the booking request. A missed or moved visit can therefore be rebooked for the next free window, and the window must not have started. `appointments.slots` accepts an optional `order_id` for this. A new order counts from now.
- **Order tokens:** a token is sealed, so an edited token is `invalid_order_token`. `orders.create` recomputes the preview: any change returns `order_token_stale`, including a preview that now fails, such as `no_stock`.
- **Equipment status:** `ordered → shipped → delivered → in_use → return_due → returned`. `return_due` is derived: when internet stops for a gateway, after the loan's last day for a hotspot. `schedule_return` records the method.
- **Payments:** payments fill what is owed in due-date order. A bill under a payment plan is split into the part already paid and one piece per installment. A current bill is therefore paid before installments that are not yet due.
- **Late fees:** the late fee uses the balance still unpaid at the end of the grace period, counting a payment from its creation unless it was returned. An active or completed plan covers its bill. After a default, the remaining balance is charged at the next bill.
- **Deposits:** a "late payment" for the deposit rule is a seeded late payment or a bill not covered by the end of its due date. A returned payment counts only through the bill it leaves uncovered.
- **After a move:** fees and charges for a premise that no longer has any service go on the account's next bill at any premise: unreturned equipment, late fees on its final bill, and pending charges. A returned-payment fee is charged to a premise that still has service. Only equipment the customer received (delivered or in use) can incur an unreturned fee.
- **Prior balance:** each bill records `prior_balance_cents`, what earlier bills still owed at close (settled payments only). It is not a line item and not part of the total, because each bill is paid on its own lines.
- **Notices about money:** bill and payment-plan notices reach the account holder even after a premise's services have stopped, so a final bill is notified. Other premise notices follow the recipient rule.
- **Newer versions:** any notification for a newer version of the same source (an outage, advisory, appointment or order) withdraws held notices for earlier versions.
- **Outages** may name `areas`, `premise_ids` or both; areas expand to their premises when the outage starts.
- **Advisory updates and lifts** may omit fields; they carry over from the previous version. An update that no longer covers the account's premise says so.
- **Seed flag:** a payment method seeded with `fails: true` always returns.
- **Connection tests before a stop:** internet with a stop ordered (`pending_stop`) still works until its stop date, so a test then passes like an active service.
- **Field name:** `outages.report` returns `report_status`, because Core reserves `status` in every result.
- **Final bills:** `billing.cycle_closed` may name a `premise_id` when nothing metered is billed, for example a final bill after a move.
- **Hotspot loans** are `effective` from their first day. They cost $10.00 per started 7-day period, counted from the first day (Dec 15–22 is one period), and last at most 30 days.
- **Charges** carry a `ref` to the object they are for (appointment, order, outage, equipment, bill or payment), so each fee or credit is applied once.
- **Dates:** a date that does not exist (such as `2027-02-30`) is rejected as `invalid_date`, or `invalid_event` in an event.

## Limitations

- No real customers, addresses or meter data (usage is synthetic); one account per App instance.
- Gas, solar and net metering, energy-assistance programs and disconnection for non-payment are out of scope.
- One business web site (see Web site); no reviewer console.
- Automatic invocation of the outbound adapter belongs to the planned runner; the example and tests invoke it explicitly.
