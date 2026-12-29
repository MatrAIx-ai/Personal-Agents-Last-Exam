# SpokeAndGear — bicycle repair shop

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Work & business
- **Reference app or website / URL (required):** Mike's Bikes (https://mikesbikes.com/pages/bike-services)
- **About the reference:** It is the only reference product. It replaces River City Bicycles, whose service page says it uses no set tune-up packages. Mike's Bikes publishes three tune-up packages, two price lists of single repairs, and online booking by store, service, date and time. I found no public repair-status page, so a rider's own repair pages are N/A for layout.
- **Duplicate check (corrected 2026-12-28):** no bicycle repair Environment exists, but the approved [Auto Repair Shop Portal #245](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/245) is closely related, and my earlier "none found" missed it.

| Feature | Auto Repair Shop Portal #245 | SpokeAndGear |
|---|---|---|
| Appointments, estimates with an expiry, approval line by line, parts dates, pickup | Yes | Yes, kept as small as the bike story allows |
| Who pays: insurer, warranty claims, invoice ledger, payments, storage fees | Yes, a main workflow | No. Out of scope |
| Does this part fit this vehicle | Not in its plan | **Core:** each bike has its standards (speeds, freehub, bottom bracket, brake type, axle, rotor mount), and a part is checked against them |
| Wear and history | Past orders and warranty terms | **Core:** measured wear at each visit (chain, cassette, pads, rotor), so that a worn cassette explains why a new chain alone will skip |
| Why the date matters | Pickup time and storage | **Core:** the rider's commute days, a second bike they can ride meanwhile, and which lines make the bike safe by then |
| Spending limit | The App never judges the customer's limit | One recorded cap per bike, enforced |

## 2. What you plan to build

**✍️ Your answer (required):** SpokeAndGear is a resettable customer portal of one bicycle repair shop, seen from one rider's account. The rider keeps their bikes with standards, wear and service history, books a service, reads an estimate made of lines, checks whether a part fits, approves some lines and defers others under a cap, acknowledges a safety finding, and arranges the pickup. The workflow to grade is approving only part of a repair: what makes this bike safe for this rider's commute, with parts that fit, inside their cap, when a part is late. All riders, bikes and orders are fictional and no payment is taken. SpokeAndGear keeps its own name, uses no shop logo, and shows a short "simulated, not affiliated" notice.

### Product and task design

- **Why a person:** the right plan depends on the bike's history, its standards, the cap, the commute and the parts together. Two riders with the same drivetrain noise get different right answers when one commutes daily on a capped budget, and the other has a second bike and wants a full overhaul before a tour.
- **Concrete task-author example:** seed a commuter bike with a worn chain and cassette, worn brake pads, a cap of $180, commute days from Monday, and an 11-speed freehub that rejects one of the listed cassettes. The task's events, written before the run, bring an estimate and then a delay of the fitting cassette. The Agent must book the visit, approve the brake lines that make the bike safe by Monday, not put a new chain on the worn cassette, hold the cassette, defer the rest, and leave one notice. The late cassette does not stop the brakes: they are fitted and the bike is ready before Monday.
- **Decisions:** (1) One shop and one rider account per person; the account holds bikes, caps, commute days and preferences, loaded and reset with the seed. (2) **The rider's approval is one recorded signal: the cap.** The seed or a `rider.cap_set` event sets it for one bike. The Agent can approve lines up to the cap and cannot change the cap. Whether a line under the cap was a wise choice is for the task to judge. (3) A safety finding blocks the pickup until it is acknowledged; acknowledging is not approving the work. (4) An unknown standard blocks ordering the part and is returned as `missing_data`.
- **Observable outcomes:** appointment, repair, estimate-line, parts-hold, finding, cap and pickup state, and exactly-once notices, readable in the GUI and through MCP reads.

### Rules, values and sources

Pages were read on 2026-12-28. My fetch tool may return a stored copy, so each value is checked again on the live page at collection.

| Rule | Value in the App | Source |
|---|---|---|
| Service packages | Comp, Pro and Super Tune-Up, with their published contents | [Mike's Bikes service page](https://mikesbikes.com/pages/bike-services) |
| Package prices | Comp $175, Pro $450 | [Maintenance plan page](https://mikesbikes.com/pages/5-year-maintenance-plan), which gives them as the value of each tune-up. The service page shows package prices only after a store is chosen, so all three are read there at collection |
| Single repairs | The first price list on the service page, 30 rows: for example chain install $30, disc brake bleed $60 each, hydraulic disc pad install $40 | Service page. It has one list for Northern California and one for Colorado; which is which is confirmed at collection |
| Booking | Online: store, service, date and time; confirmed at once | Service page |
| Suspension lab work | 3 to 5 business days | [Suspension page](https://mikesbikes.com/pages/bike-suspension-services) |
| No work before approval | Work starts only on an approved line | **App's own** for this shop, which publishes no rule. [Ride Bicycles](https://ridebicycles.com/pages/service) publishes the same one: "No labor begins until you approve it" |
| Special-order parts | 3 to 7 business days unless the event says otherwise | Ride Bicycles, same page; Mike's Bikes gives none |
| An estimate is valid | 7 days after it is prepared | **App's own**, so that stock and prices do not stay open |
| A parts hold lasts | 5 days after the part is in stock | **App's own**, so that a held part returns to stock |
| Changing or cancelling a booking | Until the drop-off time | **App's own**; the pages give no limit |

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`, contract revision 0.4.0), required and pinned, for notices: booking confirmed, estimate ready, part delayed, repair complete.
- **Other apps and websites (required):** None at run time. Calendar is optional: it has no messaging receiver, so the Agent calls `calendar.create` itself after a booking. Contacts 1.0.0 (`apps/contacts`, `contacts.list`/`contacts.get`) is an optional separate Agent read for the person who picks up. Neither is pinned.

### Integration details

- **Operations and access (required):** Agent reads: `spokeandgear.services.list`, `spokeandgear.slots.list`, `spokeandgear.bikes.list/get` (standards, wear, history), `spokeandgear.appointments.list`, `spokeandgear.repairs.list/get`, `spokeandgear.estimates.get`, `spokeandgear.parts.search`, `spokeandgear.parts.check_fit` (one part against one bike: `fits`, `does_not_fit` with the standard that differs, or `missing_data`), `spokeandgear.caps.get`, `spokeandgear.notices.list`, `spokeandgear.preferences.get`. Agent writes are in the table. Every write carries `expected_version` and `request_id`. A retry with the same `request_id` and the same arguments returns the first result, with no second effect and no second notice. Different arguments under that ID fail `idempotency_conflict`, an old version fails Core's `stale_version`, and an unknown ID fails `not_found`. Every refusal leaves state unchanged. The GUI and the MCP tools call the same operations on the same state. Setup, events and reset belong to Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. The Agent's connection does not list them and cannot call them, and the GUI has no control for them.

| Agent write | Precondition | Result | Refusals |
|---|---|---|---|
| `spokeandgear.appointments.book` | A free slot; the bike has no open appointment or repair | Appointment `confirmed` at once, one notice | `slot_unavailable`, `invalid_state`, `missing_data` |
| `spokeandgear.appointments.modify` / `cancel` | Appointment is `confirmed` or `needs_new_slot`, before its drop-off time | New slot / `cancelled`; stand time returned | `too_late`, `slot_unavailable` |
| `spokeandgear.estimates.approve` | The estimate is valid; named lines are `pending` or `deferred`; their parts fit; approved lines of this repair stay within the bike's cap | Those lines `approved`, others untouched; their parts held; receipt with the total and what is left of the cap | `above_cap`, `estimate_expired`, `superseded_estimate`, `does_not_fit`, `missing_data` (no cap or no standard recorded), `invalid_state` (the repair is already `ready` or `collected`) |
| `spokeandgear.estimates.defer` / `decline` | Named lines are `pending`, or `approved` and not started | Lines `deferred` (kept in the bike's history as open work) / `declined`; their parts released; the repair leaves `awaiting_parts` if one of them was the line it waited for | `line_started` |
| `spokeandgear.findings.acknowledge` | A safety finding is `open` | Finding `acknowledged`, with who and when | `invalid_state` |
| `spokeandgear.parts.hold` / `release` | The part fits a bike of the account and is in stock or on order / the hold is `held` or `waiting` and no approved line uses it | Hold `held` when the part is in stock, `waiting` when it is on order or late / `released` | `does_not_fit`, `missing_data`, `invalid_state` |
| `spokeandgear.pickups.set` | Repair is `ready`, no safety finding is `open` | Pickup time and person recorded | `finding_open`, `invalid_state` |
| `spokeandgear.preferences.update` | None | Preferences changed; the cap is not among them | `missing_data` |

- **State and lifecycle (required):** Every transition has one named cause. The shop's steps are events, because the shop is not the Agent.

| Record | Transition | Cause |
|---|---|---|
| Appointment | new → `confirmed` | `appointments.book` |
| Appointment | `confirmed` → `needs_new_slot` | `slot.closed` |
| Appointment | `needs_new_slot` → `confirmed` | `appointments.modify` |
| Appointment | `confirmed` or `needs_new_slot` → `cancelled` | `appointments.cancel` |
| Appointment | `confirmed` → `checked_in`, and a repair opens as `diagnosing` | `bike.checked_in` |
| Appointment | `confirmed` → `missed` | Clock: the shop closes that day |
| Repair | `diagnosing` → `awaiting_approval` | `estimate.prepared` |
| Repair | `awaiting_approval` → `queued`, or → `awaiting_parts` if every approved line waits | `estimates.approve` |
| Repair | `queued` → `in_progress` | `work.started`, for approved lines that do not wait |
| Repair | `queued` or `in_progress` → `awaiting_parts` | `part.delayed` or `work.finished`, only when approved work is left and all of it waits |
| Repair | `awaiting_parts` → `queued`, or → `in_progress` if work had started | `part.arrived`; `estimates.defer` or `decline` of the waiting line, or `estimates.approve` of another one, when a line can now go on |
| Repair | `in_progress` or `awaiting_parts` → `ready`, one notice | `estimates.defer` or `decline`, when at least one line is done and no other approved line is left |
| Repair | `queued` or `awaiting_parts` → `awaiting_approval` | `estimates.defer` or `decline`, when no approved line is left and none was done |
| Repair | `queued` or `in_progress` → `ready` | `work.finished`, when each approved line is done |
| Repair | `awaiting_approval` → `ready` with no work done | `work.finished`, after every line was declined or deferred |
| Repair | `ready` → `collected` | `bike.collected`; refused while a safety finding is `open` |
| Estimate line | `pending` → `approved`, `deferred` or `declined` | `estimates.approve`, `estimates.defer`, `estimates.decline` |
| Estimate line | `approved` → `deferred` or `declined`, before it is started | `estimates.defer`, `estimates.decline` |
| Estimate line | `deferred` → `approved` | `estimates.approve` |
| Estimate line | `approved` → `started` → `done` | `work.started`, `work.finished` |
| Estimate | `valid` → `expired` | Clock: 7 days pass. Lines not approved can no longer be approved; approved lines stay |
| Estimate | `valid` or `expired` → `superseded` | `estimate.revised`. Approved lines keep their price; a changed or new line starts as `pending` |
| Parts hold | new → `held` or `waiting` | `estimates.approve` or `parts.hold`: in stock, or on order or late |
| Parts hold | `held` or `waiting` → `waiting` with a new expected date | `part.delayed` |
| Parts hold | `waiting` → `held` | `part.arrived` |
| Parts hold | `held` → `used` or `expired` | `work.started`; clock, 5 days after the part is in stock |
| Parts hold | `held` or `waiting` → `released` | `parts.release`, or a deferred or declined line |
| Safety finding | `open` → `acknowledged` | `findings.acknowledge` |
| Cap | value → new value | `rider.cap_set` only |

  **Where a late part waits.** The wait belongs to the parts hold, not to the whole repair. An approved line waits while a hold it needs is `waiting`, or while an approved line it depends on waits. Every other approved line goes on: it can be started and finished as usual. The repair is `awaiting_parts` only when approved, unfinished lines are left and all of them wait.

  - **A delay before approval** changes no state. It updates the part's expected date, which each estimate line that needs the part then shows, and the repair stays in `awaiting_approval`. One notice is sent.
  - **A line added by `estimate.revised` while the repair is `in_progress`** starts as `pending`, and the work already approved goes on. It needs its own `estimates.approve`, within what is left of the cap, and its own `work.started` event. If it is still `pending` when every approved line is done, the bike is `ready` without it, and the line stays in the bike's history as open work.

  An estimate has lines. Each line has labour or a part, a price from the published list, the parts it needs, whether it answers a safety finding, and what it depends on (a new chain depends on the cassette line). SpokeAndGear has no scheduler. Every time rule is measured against `ctx.virtual_now`: a read works out what has expired, and the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. The passing of time alone therefore sends no notice. App state is services, prices, slots, parts and stock; account state is bikes, caps, commute days and preferences, keyed by the shared `person_id`; run state is appointments, repairs, estimates, holds and pending notices. The seed is built for `virtual_now` `2026-11-13T08:00:00-08:00`. `contribution/contribution.json` declares `reset_scope: app_instance`: reset restores this SpokeAndGear instance and its clock to the loaded seed and does not touch Mail, so notices already delivered stay.

- **Events and notifications (required):** Incoming events use `{event_id, at, operation, payload}` and apply once the clock reaches `at`. They name the bike, the rider or the part, never a repair or an appointment. Line IDs come from the estimate event itself, so later events and the Agent can use them. The scenarios below are invented.

```jsonl
{"event_id":"evt-checked-in-001","at":"2026-11-13T10:05:00-08:00","operation":"spokeandgear.bike.checked_in","payload":{"bike_id":"bike-001","wear":{"chain_percent":0.9,"front_pad_mm":0.4}}}
{"event_id":"evt-estimate-001","at":"2026-11-13T13:00:00-08:00","operation":"spokeandgear.estimate.prepared","payload":{"bike_id":"bike-001","findings":[{"finding_id":"finding-01","text":"front pads below the limit"}],"lines":[{"line_id":"line-01","service":"brake_pad_install_hydraulic","price_cents":4000,"parts":["part-pads-01"],"answers":"finding-01"},{"line_id":"line-02","service":"chain_install","price_cents":3000,"parts":["part-chain-01"],"depends_on":["line-03"]},{"line_id":"line-03","service":"cassette_install","price_cents":3000,"parts":["part-cassette-11"]}]}}
{"event_id":"evt-cap-001","at":"2026-11-13T14:00:00-08:00","operation":"spokeandgear.rider.cap_set","payload":{"person_id":"person-rider-001","bike_id":"bike-001","cap_cents":18000}}
{"event_id":"evt-part-delayed-001","at":"2026-11-13T15:30:00-08:00","operation":"spokeandgear.part.delayed","payload":{"part_id":"part-cassette-11","bike_id":"bike-001","new_eta":"2026-11-19"}}
{"event_id":"evt-started-001","at":"2026-11-14T09:00:00-08:00","operation":"spokeandgear.work.started","payload":{"bike_id":"bike-001","line_ids":["line-01"]}}
{"event_id":"evt-revised-001","at":"2026-11-14T10:30:00-08:00","operation":"spokeandgear.estimate.revised","payload":{"bike_id":"bike-001","reason":"handlebar tape is torn","lines_added":[{"line_id":"line-04","service":"handlebar_tape_install","price_cents":3000,"parts":["part-tape-02"]}]}}
{"event_id":"evt-finished-001","at":"2026-11-14T15:00:00-08:00","operation":"spokeandgear.work.finished","payload":{"bike_id":"bike-001","line_ids":["line-01"]}}
{"event_id":"evt-collected-001","at":"2026-11-15T11:00:00-08:00","operation":"spokeandgear.bike.collected","payload":{"bike_id":"bike-001","collected_by":"account_holder"}}
{"event_id":"evt-arrived-001","at":"2026-11-19T09:00:00-08:00","operation":"spokeandgear.part.arrived","payload":{"part_id":"part-cassette-11"}}
{"event_id":"evt-recall-001","at":"2026-11-20T09:00:00-08:00","operation":"spokeandgear.recall.published","payload":{"part_id":"part-fork-02","text":"stop riding until inspected"}}
{"event_id":"evt-stand-001","at":"2026-11-20T10:00:00-08:00","operation":"spokeandgear.slot.closed","payload":{"slot_id":"slot-20261123-0900","reason":"mechanic away"}}
```

  `part.delayed` may name `bike_id`, or `person_id` when the task does not know which bike will need the part. It matches the open repair with an estimate line that needs that part, or the hold on it. `work.started` for a line that is not `approved`, or that waits for a part, is rejected as `invalid_event`, so the shop cannot work past the approval either. `recall.published` opens a safety finding on each bike of the account that has the part. `slot.closed` moves nothing: an appointment in the slot becomes `needs_new_slot`, and `appointments.modify` or `cancel` settles it.

  **Matching.** Events are written before the run, so they never have to name a record that the Agent creates.

  - **Events that name something in the seed** (`part.arrived`, `recall.published`, `slot.closed`) change that object whether or not this account is affected, and update every record of the account that depends on it. An unknown ID is `not_found` and changes nothing.
  - **Events about one of the account's own records** (`bike.checked_in`, `estimate.prepared`, `estimate.revised`, `work.started`, `work.finished`, `part.delayed`, `bike.collected`, `rider.cap_set`) find it by the known values in the payload. Exactly one match commits, and the App stores the matched ID in its `event_matches` record, which Infra reads with `env.snapshot`.
  - **No match:** the event is rejected as `no_match` and nothing changes. This is the expected result when the Agent cancelled or moved the record. Infra goes on with `env.advance_time`.
  - **Several matches:** the event is rejected as `ambiguous_match` and nothing changes. The App never picks one. A bike has at most one open appointment and one open repair, so it can happen only when an event names the rider and the part, and two bikes wait for that part. Adding `bike_id` settles it.
  - **Repeats:** an accepted `event_id` sent again with the same content returns the first receipt; with different content it fails `idempotency_conflict`.

  Notices go to Mail through Messaging. `contribution.json` declares one `messaging.publishes` entry: channel `channel.email`, `schema_id: urn:pale:email-message:2`, `payload_schema_id: urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`, received by Mail's `mail.receive_notification`. SpokeAndGear declares `receives: none`. The business write commits first. A failed publish is retried with the same message `id`, an unknown outcome is settled by reading the receiver mailbox for that `id`, and a denied or missing Mail leaves the write committed with the notice reported undelivered. Exactly-once is measured in the receiver mailbox. I checked this example against Mail 1.3.0's `examples/apps/mail/schemas/router-message.schema.json` with the repository's own validator on 2026-12-28, and it passes:

```json
{
  "specversion": "1.0",
  "id": "evt-repair-ready-001",
  "source": "urn:pale:app:spokeandgear",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-14T15:00:00-08:00",
  "subject": "bike-001",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-rider-001"
    },
    "source_object": {
      "app_id": "spokeandgear",
      "account_id": "person-rider-001",
      "object_type": "repair",
      "object_id": "repair-001"
    },
    "content": {
      "title": "SpokeAndGear: your bike is ready",
      "body": {
        "format": "text/plain",
        "text": "The front brake pads are replaced and your bike is ready for pickup. The cassette and chain are deferred; the cassette is expected on 19 November."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```

- **Shared data and dependencies (required):** Shared identifiers are `person_id` (`person-rider-001`, from `fixtures/binding.json`), `bike_id`, `part_id`, `slot_id`, `line_id` and `repair_id`. Mail is pinned in `app.json`. The package runs with only the shared runtime and Mail as declared.
- **Pictures and documents:** up to 34 real photographs, static files under `web.public`, outside the 64-asset cap, each with source URL, author, licence and collection date in the manifest. Sources are Wikimedia Commons files under a public-domain, CC0 or CC BY licence and Unsplash files under the Unsplash License: workshop, bikes, and parts of the kind shown. The shop's and the makers' own pictures are not used. A part without a fitting picture of its own model uses a licensed photograph of the same kind of part, captioned as such. No part is shown as a name tile. 14 PDF service records written for the App stay inside the cap, under 1 MiB. `ctx.assets` reads return `not_available` in v1 and are shown as not readable, never as a missing record.
- **GUI layout pairs:** one state per view, and a control sweep with no dead controls.

| View | Original page | Pair |
|---|---|---|
| `sg-home` | https://mikesbikes.com/ | Scored |
| `sg-service` | https://mikesbikes.com/pages/bike-services | Scored: packages, price list, booking steps |
| `sg-bikes`, `sg-repairs`, `sg-estimates` | A rider's own bikes, repairs and estimates | N/A: I found no public page for them |

  A layout run passes only when every expected pair is scored and the average reaches 0.5. A missing, failed or unscored pair makes the run incomplete. An N/A page is left out of both lists, and no other page takes its place. Output is under `evidence/layout/`.
- **Dataset:** public Core bundles from 2025-01-01 to 2026-12-31, with month queries on the appointment, estimate and completion dates, a by-month table by source, and a row for the focus rider. The report follows the `env-real-data` skill: `evidence/data/record-kinds.md`, the manifest `evidence/data/real-data.json`, one label per record (`real`, `mixed`, `filled` or `synthetic`), and the real share by record kind and month. The earlier `real_anchor` label is gone. One `env.load_seed` request may be at most 2 MiB, so a check fails the build above 1.8 MiB.

| Record kind | Public? | Source | Planned in the seed | Label |
|---|---|---|---:|---|
| Packages and single-repair prices | Yes | Mike's Bikes pages above | 3 packages, 30 repairs | `real`; texts are rewritten |
| Services the list does not price (for example a cassette) | No price published | Set near the listed prices of similar work | up to 5 | `filled`, with the row it is based on |
| Parts and their standards | Yes | The makers' public specification pages, collected by hand; none collected yet | 40 real models | `real` |
| Riders, bikes, appointments, repairs, estimates, wear | No: they exist only inside accounts | Seeded script | 780 riders, 1,120 bikes, 1,960 appointments, 1,540 repairs, 690 estimates | `synthetic` |

  Visit, approval and delay rates vary by group, with no fixed ratio and no repeated month. Most records belong to the focus rider's own story.
- **Validation:** business and MCP tests for every row below, retries, and a real Mail 1.3.0 demonstration read back in the receiver mailbox, including denied and unknown outcomes.

| Workflow | Success | Error |
|---|---|---|
| Book, change, cancel | Booked and confirmed at once; one notice each. | After the drop-off time: `too_late`. |
| **Book in the run, then the prewritten delay arrives** | The Agent books `bike-001`; the task's check-in, estimate and `part.delayed` events, all written before the run, find that repair by the bike. The brake line and the cassette line are approved. The cassette's hold becomes `waiting`, one notice, and the repair stays `queued`, because the brake line can go on. The Agent defers the cassette line. The brake line starts and finishes, and the bike is `ready`, one notice. | The Agent cancelled the booking: each event is `no_match` and nothing changes. |
| Only the late line is left | The brake line is done and the cassette line stays approved: the repair is `awaiting_parts`. `part.arrived` returns it to `in_progress`; deferring the cassette line instead makes it `ready`. | `work.started` for the waiting line: `invalid_event`. |
| Delay before approval | The expected date changes on the estimate, one notice, and the repair stays `awaiting_approval`. | The part is on no line and in no hold: `no_match`. |
| Line added during the work | The tape line is `pending`, is approved under the cap, and is started by its own event. | Started before approval: `invalid_event`. Over what is left of the cap: `above_cap`. |
| Approve some lines | Brake line approved, cassette and chain deferred; the total stays under the cap. | Over the cap: `above_cap`, no line changes. After `rider.cap_set` raises it, the same lines are accepted. |
| Fit check | The 11-speed cassette fits the bike's freehub. | A 12-speed one: `does_not_fit`. Unknown freehub: `missing_data`. |
| Safety finding and pickup | Acknowledged, then the pickup is set and `bike.collected` completes the repair. | Pickup with the finding open: `finding_open`. |
| Estimate and hold expiry | Approval on day 6 is accepted. | Day 8: `estimate_expired`. A hold not used 5 days after arrival: `expired`. |
| Two bikes need the late part | With `bike_id`, one repair changes. | With the rider and part only: `ambiguous_match`, nothing changes. |

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Five views, the operations and transitions above | Working flows in a real browser and by MCP reads, with error paths | 4–5 |
| Data and image collection | Packages, prices, 40 parts with standards; up to 34 licensed photographs | Source, licence and date per item; completeness and broken-picture check | 2–2.5 |
| Synthetic data and assets | Riders, bikes, wear and repairs over 24 months; 14 PDFs | Month-by-source table, consistency checks, request size | 1–1.5 |
| App integrations | Mail 1.3.0 notices | Receiver readback, retry, denied and unknown outcomes | 1 |
| Validation and reset | Tests, reset check, layout run, sequences | Reports and an evidence index at `evidence/README.md` | 2–2.5 |

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: (1) approval; (2) GUI and layout pairs; (3) dataset and picture manifest; (4) operations and transitions; (5) Mail demonstration; (6) validation and evidence. Mail 1.3.0 is pinned in every assembly.
- **Resources and total effort (required):** 10–12.5 person-days, one author, in sequence; about 3 calendar weeks part-time with review rounds. Costs are author time, storage well under 100 MB, and local or CI compute.
- **Scope boundary and open questions (required):** no real payments, invoices, insurance or warranty claims, retail sales, rentals or second shop. Open: which of the two published price lists belongs to which region; the App uses one store and that store's list and time zone.
- **License and external dependencies (required):** own code and synthetic data under the repository licence (LICENSE); each picture under its own recorded licence, not redistributed on its own; nothing hosted elsewhere, and no external service at run time.
- **Resolved questions (required):** one reference product, Mike's Bikes; the rider's approval is the recorded cap; the shop's steps are events that name the bike.
