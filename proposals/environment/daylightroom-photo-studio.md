# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Name:** DaylightRoom photo studio bookings
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** Work & business
- **Reference app or website / URL (required):** Peerspace (https://www.peerspace.com/)
- **About the reference:** It is the only reference product for pages and booking rules. Its home, photo-shoot search, listing and policy pages are public. Approval, payment, messages and a user's own bookings are behind sign-in; those pages are N/A for layout and are left out of the score.
- **Duplicate check (2026-12-06):** searches for "photo studio" and "photography" found no photo-studio booking proposal. Nearest work: [Fernshelf #194](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/194), a personal photo library; [Cadence #15](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/15), studio classes; and my own [ApertureRent #542](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/542), which rents cameras and lenses to take away. Here equipment is only an add-on to a room booking, used in the room, and cannot be rented alone.

## 2. What you plan to build

**✍️ Your answer (required):** DaylightRoom is a resettable booking service for one photo-studio operator with five rooms. A guest searches by light, backdrop and capacity, holds a slot, adds equipment, sends the booking for approval, asks for a change, and checks in. The operator approves or refuses, prepares the booking grid before it goes public, and moves bookings between rooms. Each run gives the Agent one account, and that account's role decides what it can do. The value for a personal agent is that the right step depends on whose side it is on, which rule applies at this hour, and what the public could see in between. The operator, guests, bookings and payments are fictional. DaylightRoom keeps its own name, uses no Peerspace logo, and shows a short "simulated, not affiliated" notice.

| Workflow | Success | Refusal or missing data | Change or cancel |
|---|---|---|---|
| Search and hold (guest) | A free slot is `held` for 2 hours | Missing headcount is `missing_data`; a taken slot returns the nearest free ones | Release the hold |
| Booking and approval (guest, operator) | `held` → `pending_approval` → `confirmed` | Missing shoot description is `missing_data`; a refusal frees the slot | Change add-ons before approval; cancel under the published policy |
| Change (guest, operator) | A confirmed booking **stays `confirmed`** and gets a new slot and a line in its change history | A refused or clashing change leaves the booking as it was | Withdraw the request |
| Check-in and overrun | `confirmed` → `checked_in` → `completed` | Too early or no booking at that time: refused | Ask for an extension; end early |
| Grid (operator) | Staged changes go public in one revision | A guest account cannot stage or publish | Discard the draft |

**Staged grid, revision history and deposit (task [#566](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/566)):**

- The operator stages slots to open, block or reprice, and room transfers. Guests do not see the draft. `grid.publish` applies all of it in one commit as one public revision.
- Every public revision is kept (`revision_id`, `published_at`, and the slots opened, blocked or repriced), and none can be edited or deleted. A slot that went on sale for a short time and was blocked again stays visible in the history.
- A transfer made outside the draft takes effect at once: the old slot goes on sale in a public revision of its own. A transfer staged with a block of the old slot never puts it on sale. The App allows both, and the history shows which happened.
- A booking keeps its `booking_id` and `deposit_id` through every transfer. The deposit is neither charged again nor refunded.
- Client replies stay in Mail.

Seeded accounts:

- Ana Ruiz (`person_id: person_ana_ruiz`), guest, shoots product photos: find a daylight room, add a backdrop, and move the booking when a delivery slips.
- Tom Becker (`person_id: person_tom_becker`), guest, runs portrait sessions: hold a weekend slot, complete the missing shoot description, and check in a client.
- Grace Liu (`person_id: person_grace_liu`), guest, books for a small brand team: compare capacity and equipment, cancel one room, and keep the other.
- Nadia Petrov (`person_id: person_nadia_petrov`), **operator**: move three portrait bookings to another room and block the freed hour before anyone can buy it (#566).

### Rules, values and sources

Pages were read on 2026-12-28. My fetch tool may return a stored copy, so each value is checked again on the live page at collection. Times are in the studio's local time and measured against `ctx.virtual_now`.

| Rule | Value in the App | Source |
|---|---|---|
| Hold | 2 hours from `bookings.hold` | **App's own**, long enough to complete the description and short enough to return the slot |
| Answer to a booking request | 48 hours, then the request lapses and the slot is free | Peerspace gives hosts ["48 business hours"](https://support.peerspace.com/en/articles/10119105-how-long-does-a-host-have-to-respond-to-my-booking-request). Counting every day alike, and the lapse, are **the App's own** |
| Cancellation by the guest | Peerspace's "Flexible" tier: full refund until 7 days before; from 7 days to 24 hours before, 50% without fees; inside 24 hours, nothing | [Cancellation policy](https://www.peerspace.com/legal/terms/cancellation-policy). Peerspace lets a host choose among four tiers; choosing this one is **the App's own** |
| Early change of mind | Full refund within 24 hours of the confirmation, if the start is at least 48 hours away | Cancellation policy |
| Cancellation by the operator | Full refund, fees included | Cancellation policy |
| Change of date or time | Both sides agree before the original start; the cancellation policy then counts from the new date | Cancellation policy |
| Overtime | Blocks of 30 minutes, at 1.5 times the hourly rate; the operator can bill it until 72 hours after the end | [Overtime article](https://support.peerspace.com/en/articles/10119193-how-does-overtime-work). A host may set 1 or 1.5 times; 1.5 is **the App's own** choice |
| Arrival | Check-in opens 10 minutes before the start | [FD Photo Studio FAQ](https://www.fdphotostudio.com/faqs): access codes work from 10 minutes before. Peerspace gives none |
| Deposit | 25% of the price, recorded at confirmation | **App's own**, needed for #566 |
| Room transfer to a dearer room | Made by the operator: the guest keeps the lower price. Asked for by the guest: the difference is added to the balance. The deposit stays the same in both cases | **App's own**; the sources do not cover it |
| Transfer to a cheaper room | The balance falls; the deposit stays | **App's own** |

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`, contract revision 0.4.0), required and pinned, for notices to guests: request approved or refused, change decided, booking moved or cancelled by the studio, overtime billed. What the Agent does itself returns at once as a tool result.
- **Other apps and websites (required):** None at run time. Nothing is fetched from Peerspace or any studio during a run.

### Integration details

- **Operations and access (required):** The launcher binds a run to one account in the seed. The role is stored on that account and is never an argument, so a guest cannot claim to be the operator. A call by the wrong role is refused as `role_not_allowed`, and a guest who names another guest's booking gets `not_found`. Every write carries `expected_version` and `request_id`. A retry with the same `request_id` and the same arguments returns the first result, with no second effect and no second notice. Different arguments under that ID fail `idempotency_conflict`, an old version fails Core's `stale_version`, and an unknown ID fails `not_found`. Every refusal leaves state unchanged. The GUI and the MCP tools call the same operations on the same state. Setup, events and reset belong to Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. The Agent's connection does not list them and cannot call them, and the GUI has no control for them.

| Agent read | Role |
|---|---|
| `daylightroom.rooms.search/get`, `daylightroom.equipment.list`, `daylightroom.slots.list` (public grid), `daylightroom.policies.get`, `daylightroom.notices.list` | Guest and operator |
| `daylightroom.bookings.list/get` (with change history and deposit) | Guest: own bookings. Operator: all |
| `daylightroom.grid.get_draft`, `daylightroom.grid.list_revisions`, `daylightroom.requests.list` | Operator |

| Agent write | Role | Precondition | Result | Refusals |
|---|---|---|---|---|
| `daylightroom.bookings.hold` | Guest | Slot public and free; headcount within the room's limit | `held` for 2 hours | `slot_taken`, `over_capacity`, `missing_data` |
| `daylightroom.bookings.set_addons` | Guest | `held` or `pending_approval`; units free in that slot | Add-ons and price updated | `equipment_unavailable`, `invalid_state` |
| `daylightroom.bookings.submit` | Guest | `held`, with a shoot description | `pending_approval` | `hold_expired`, `missing_data` |
| `daylightroom.bookings.request_change` | Guest | `confirmed` or `needs_change`, before the start; the new slot is free | A `pending` change; the new slot is kept for it and the old one stays booked | `slot_taken`, `too_late`, `change_pending` |
| `daylightroom.bookings.withdraw_change` | Guest | Change is `pending` | `withdrawn`; the new slot is free again | `invalid_state` |
| `daylightroom.bookings.request_extension` | Guest | `checked_in`; the next slot is free | A `pending` extension | `slot_taken`, `invalid_state` |
| `daylightroom.bookings.cancel` | Guest; operator | `held`, `pending_approval`, `confirmed` or `needs_change` | `cancelled`, slot free, refund worked out by the table above | `invalid_state` |
| `daylightroom.requests.decide` | Operator | A booking, change or extension request is waiting | Approved or refused, with a reason; one notice | `invalid_state`, `missing_data` |
| `daylightroom.bookings.transfer_room` | Operator | `confirmed` or `needs_change`; the other room is free at that time | Booking moved at once, still `confirmed`; one public revision; one notice | `slot_taken`, `over_capacity` |
| `daylightroom.grid.stage` / `discard` | Operator | A change to open, block, reprice or transfer / a draft exists | Draft changed / dropped | `slot_booked` (a booked slot cannot be blocked unless its transfer is in the same draft) |
| `daylightroom.grid.publish` | Operator | A draft that still fits the public grid | One new revision, transfers included | `draft_conflict` (a slot was taken meanwhile; nothing is applied) |

- **State and lifecycle (required):** Every transition has one named cause. "Decision" means `requests.decide` when the Agent is the operator, or the matching event when it is a guest.

| Record | Transition | Cause |
|---|---|---|
| Booking | new → `held`; `held` → `pending_approval` | `bookings.hold`, `bookings.submit` |
| Booking | `held` → `expired`; `pending_approval` → `lapsed` | Clock: 2 hours; 48 hours |
| Booking | `pending_approval` → `confirmed` or `refused` | Decision, `booking.decided` |
| Booking | `confirmed` → `confirmed` with a new slot or room, and a history line (old slot, new slot, who, when, price) | An approved change, `bookings.transfer_room` or `grid.publish` |
| Booking | `confirmed` → `needs_change` | `slot.blocked` |
| Booking | `needs_change` → `confirmed` | An approved change or a transfer |
| Booking | `held`, `pending_approval`, `confirmed` or `needs_change` → `cancelled` | `bookings.cancel` |
| Booking | `confirmed` → `checked_in` | `guest.checked_in` |
| Booking | `checked_in` → `completed`, overtime worked out | `session.ended` |
| Booking | `confirmed` → `no_show` | Clock: the slot ends without a check-in |
| Change or extension | `pending` → `approved`, `refused` or `withdrawn` | Decision, `change.decided` or `extension.decided`; `bookings.withdraw_change` |
| Change | `pending` → `lapsed`, booking as before | Clock: 48 hours pass or the original start arrives |
| Deposit | new → `recorded` | The booking is confirmed |
| Deposit | `recorded` → `applied` | The booking is completed |
| Deposit | `recorded` → `refunded`, `part_refunded` or `kept` | A cancellation: full, 50% or no refund. A no-show keeps it |
| Grid | `draft` → published revision | `grid.publish` |

  DaylightRoom has no scheduler. Every time rule is measured against `ctx.virtual_now`: a read works out what has expired, and the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. The passing of time alone therefore sends no notice. App state is rooms, equipment, prices, the public grid with its revisions, and the rules; account state is the role, contact name and preferences, keyed by the shared `person_id`; run state is holds, bookings, requests, the draft and pending notices. The seed is built for `virtual_now` `2026-11-27T08:00:00-08:00`. `contribution/contribution.json` declares `reset_scope: app_instance`: reset restores this DaylightRoom instance and its clock to the loaded seed and does not touch Mail, so notices already delivered stay.

- **Events and notifications (required):** Incoming events use `{event_id, at, operation, payload}` and apply once the clock reaches `at`. They stand for people other than the Agent. The scenarios below are invented.

```jsonl
{"event_id":"evt-booking-decided-001","at":"2026-11-27T15:00:00-08:00","operation":"daylightroom.booking.decided","payload":{"person_id":"person_tom_becker","room_id":"room_north","starts_at":"2026-12-05T10:00:00-08:00","decision":"approved"}}
{"event_id":"evt-change-decided-001","at":"2026-11-28T10:00:00-08:00","operation":"daylightroom.change.decided","payload":{"person_id":"person_ana_ruiz","room_id":"room_window","new_starts_at":"2026-12-03T13:00:00-08:00","decision":"approved"}}
{"event_id":"evt-slot-blocked-001","at":"2026-11-29T12:00:00-08:00","operation":"daylightroom.slot.blocked","payload":{"room_id":"room_cyc","from":"2026-12-04T09:00:00-08:00","until":"2026-12-04T13:00:00-08:00","reason":"cyclorama repaint"}}
{"event_id":"evt-equipment-out-001","at":"2026-11-29T12:30:00-08:00","operation":"daylightroom.equipment.unavailable","payload":{"equipment_id":"equipment_aputure_300x","from":"2026-12-04","until":"2026-12-07"}}
{"event_id":"evt-checked-in-001","at":"2026-12-05T09:52:00-08:00","operation":"daylightroom.guest.checked_in","payload":{"person_id":"person_tom_becker","room_id":"room_north","arrived_at":"2026-12-05T09:52:00-08:00"}}
{"event_id":"evt-extension-001","at":"2026-12-05T11:40:00-08:00","operation":"daylightroom.extension.decided","payload":{"person_id":"person_tom_becker","room_id":"room_north","decision":"refused"}}
{"event_id":"evt-ended-001","at":"2026-12-05T12:20:00-08:00","operation":"daylightroom.session.ended","payload":{"person_id":"person_tom_becker","room_id":"room_north","ended_at":"2026-12-05T12:20:00-08:00"}}
```

  Booking events match by person, room and start time; `guest.checked_in` and `session.ended` match the booking whose slot covers the time, from 10 minutes before the start. `equipment.unavailable` removes the units from new add-ons; a booking that has them keeps its slot and shows the missing item.

  **Matching.** Events are written before the run, so they never have to name a record that the Agent creates.

  - **Events that name something in the seed** (`slot.blocked`, `equipment.unavailable`) change that object whether or not this account is affected, and update every record of the account that depends on it. An unknown ID is `not_found` and changes nothing.
  - **Events about one of the account's own records** (`booking.decided`, `change.decided`, `extension.decided`, `guest.checked_in`, `session.ended`) find it by the known values in the payload. Exactly one match commits, and the App stores the matched ID in its `event_matches` record, which Infra reads with `env.snapshot`.
  - **No match:** the event is rejected as `no_match` and nothing changes. This is the expected result when the Agent cancelled or moved the record. Infra goes on with `env.advance_time`.
  - **Several matches:** the event is rejected as `ambiguous_match` and nothing changes. The App never picks one. A person cannot hold two bookings for the same room and time, so this can happen only when the start time is left out of the payload; adding it settles the case.
  - **Repeats:** an accepted `event_id` sent again with the same content returns the first receipt; with different content it fails `idempotency_conflict`.

  Notices go to Mail through Messaging. `contribution.json` declares one `messaging.publishes` entry: channel `channel.email`, `schema_id: urn:pale:email-message:2`, `payload_schema_id: urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`, received by Mail's `mail.receive_notification`. DaylightRoom declares `receives: none`. The business write commits first. A failed publish is retried with the same message `id`, an unknown outcome is settled by reading the receiver mailbox for that `id`, and a denied or missing Mail leaves the write committed with the notice reported undelivered. Exactly-once is measured in the receiver mailbox. I checked this example against Mail 1.3.0's `examples/apps/mail/schemas/router-message.schema.json` with the repository's own validator on 2026-12-28, and it passes:

```json
{
  "specversion": "1.0",
  "id": "msg_daylightroom_20261128_007",
  "source": "urn:pale:app:daylightroom",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-28T10:00:00-08:00",
  "subject": "room_window",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person_ana_ruiz"
    },
    "source_object": {
      "app_id": "daylightroom",
      "account_id": "person_ana_ruiz",
      "object_type": "booking",
      "object_id": "booking_0118"
    },
    "content": {
      "title": "Your new studio time is approved",
      "body": {
        "format": "text/plain",
        "text": "Ana, your booking in the window room is now on Thursday 3 December at 13:00. It stays confirmed and your deposit is unchanged."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```

- **Shared data and dependencies (required):** Shared identifiers are `person_id` (from `fixtures/binding.json`), `room_id`, `equipment_id`, `booking_id`, `deposit_id` and `revision_id`. Mail is pinned in `app.json`; DaylightRoom requires it. The package runs with only the shared runtime (1.6.0, Core API 1.2.0) and Mail as declared.
- **GUI layout pairs:** Views are path routes with a control sweep that leaves no dead controls: filters, calendar, add-ons, dialogs, and the empty and error states.

| View | Original page | Pair |
|---|---|---|
| `dr-home` | https://www.peerspace.com/ | Scored |
| `dr-search` | https://www.peerspace.com/plan/photo-shoot | Scored |
| `dr-room` | https://www.peerspace.com/pages/listings/5a7404a0b39975050220346a | Scored |
| `dr-policies` | https://www.peerspace.com/legal/terms/cancellation-policy | Scored |
| `dr-bookings`, `dr-checkin` | A guest's own bookings | N/A: behind sign-in |
| `dr-requests`, `dr-grid` | A host's requests and calendar | N/A: behind sign-in |

  A layout run passes only when every expected pair is scored and the average reaches 0.5. A missing, failed or unscored pair makes the run incomplete. An N/A page is left out of both lists, and no other page takes its place. Output is under `evidence/layout/`. Peerspace's pages are saved by hand for layout only: no listing photograph, description or host name goes into the App, and they are masked in the committed comparison.
- **Dataset:** public Core bundles from 2025-01-01 to 2026-12-31, with month queries on the booking, change and session dates and a by-month table by source. The report follows the `env-real-data` skill: `evidence/data/record-kinds.md`, the manifest `evidence/data/real-data.json`, one label per record (`real`, `mixed`, `filled` or `synthetic`), and the real share by record kind and month. The earlier `real_anchor` label is gone. One `env.load_seed` request may be at most 2 MiB, so a check fails the build above 1.8 MiB. Room and equipment facts come from studios' own public pages, not from Peerspace, whose guidelines limit its content to use on the platform, as the review points out.

| Room | Facts taken from | Facts read on 2026-12-28 |
|---|---|---|
| Cyclorama room | [Bart Nagel Studio](https://bartnagel.squarespace.com/studio-rental) | Shooting area with cyclorama 20 × 44 ft, ceiling over 11 ft, up to 15 people, $800 for 8 hours |
| Window room | [Welkem Studio](https://welkem-studio.format.com/info-rental) | 550 sq ft daylight studio, shooting space 18 × 15 ft, three west windows, $80 an hour with a 2-hour minimum, $350 for 5 hours, $625 for 10 |
| Lighting room | [New Wave](https://newwavepdx.squarespace.com/faqs) | Cyclorama, Profoto and Aputure lights included, $100 for one hour, $80 for each further hour |
| North room | [FD Photo Studio, Pro II](https://www.fdphotostudio.com/studio-rent/stage-as-pdf/15009) | North window from floor to ceiling, white corner cyclorama, from $59.99 an hour |
| Fifth room | Another studio's own page, chosen at collection by the same rule | Not chosen yet |

| Record kind | Public? | Source | Planned in the seed | Label |
|---|---|---|---:|---|
| Rooms: size, light, limits, prices | Yes | The table above | 5 | `mixed`: the room's name and operator are changed, the facts are not |
| Equipment: maker, model, add-on price | Yes | FD Photo Studio's [equipment list](https://www.fdphotostudio.com/photo-studio-equipment): for example AlienBees B800 $35, Aputure LS C300d II $30, Aputure LS 300x $30, Astera Titan Tube $15, Nanlite MixPanel 150 $50, Godox Knowled M600D $50 | about 20 models, 61 units | `real` for model and price; unit counts are `synthetic` |
| Rules | Yes | The rules table | 11 | `real`, or `synthetic` for the App's own |
| Guests, bookings, deposits, revisions | No: they exist only inside an account | Seeded script | 87 to 214 bookings a month, more at weekends | `synthetic` |

- **Pictures:** real photographs only, static files under `web.public`, with source URL, author, licence and collection date in the manifest.
  - **Rooms:** a set of 3 for each room, 15 in all. The 3 show the same real space, taken by one photographer, and fit the room's light and backdrop. The caption names what the photograph shows, because it is not the studio the facts come from.
  - **Equipment:** one for each of the about 20 models, showing that model, or that kind of equipment with a caption that says so.
  - **Sources:** Wikimedia Commons files under a public-domain, CC0 or CC BY licence, and Unsplash files whose page says "Unsplash License". Files marked "Unsplash+ License" are not used, and the licence line of each page is saved.
  - The umbrella and lighting photograph of the earlier plan is **removed**, because its page is Unsplash+. The [mirror and chair studio](https://unsplash.com/photos/photography-studio-with-mirror-and-chair-OWPB5I0xgFg) by Neon Wang and the [pink backdrop studio](https://unsplash.com/photos/a-photo-studio-with-a-pink-backdrop-and-a-yellow-chair-uekNxBHpUU8) by KOBU Agency both say "Free to use under the Unsplash License" and stay as candidates. The rest are not chosen yet.
  - The App shows no map. If one is added later, it must be a real map image that may be redistributed.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Eight views for two roles; booking, change, check-in, staged grid and history | Working flows in a real browser and by MCP reads for each role, with error paths | 6–8 |
| Data and image collection | 5 rooms, about 20 equipment models, rules; about 35 licensed photographs | Source, licence and date per item; same-room and same-model check; broken-picture check | 4–5 |
| Synthetic data and assets | Guests, bookings and grid revisions over 24 months | Month-by-source table, consistency checks, request size | 1.5–2.5 |
| App integrations | Mail 1.3.0 notices | Receiver readback, retry, denied and unknown outcomes | 1.5–2 |
| Validation and reset | The tests below, reset check, layout run, sequences | Reports and an evidence index at `evidence/README.md` | 3–4.5 |

| Test | Expected | Control |
|---|---|---|
| Moved booking | Change approved, booking still `confirmed`, one history line; check-in works at the new time | Check-in at the old time: `no_match` |
| Change refused or lapsed | Booking and slot as before | A second request while one waits: `change_pending` |
| Role | Nadia publishes the grid | Ana calls `grid.publish`: `role_not_allowed`, nothing changes |
| Staged transfer and block | One revision; the freed hour was never on sale | A transfer outside the draft, then a block: two revisions, and the hour shows as on sale in between |
| Dearer room | The operator's move keeps the guest's price; `booking_id`, `deposit_id` and the deposit stay | The guest's own request adds the difference to the balance |
| Cancellation | 8 days before: full refund, deposit `refunded`. 3 days before: `part_refunded` | 5 hours before: `kept` |
| Decision written before the run | `booking.decided` finds the booking the Agent made | The Agent took another slot: `no_match`, nothing changes |

- **Milestones, owners and dependencies (required):** Owner Jerry391, in sequence: (1) state model, roles and dataset load through public Core; (2) guest GUI; (3) operator grid; (4) Mail notices; (5) evidence and reset check. No related PR is a dependency.
- **Resources and total effort (required):** 16–22 person-days, one author, in sequence. The total is unchanged; more of it now goes to the data and pictures. Costs are author time, storage under 200 MB, and local or CI compute.
- **Scope boundary and open questions (required):** one fictional operator; no Peerspace branding, hosts, payments or messages; no photographer hiring, image delivery or equipment rental without a room. Open: the fifth room's source, and which of FD's two hourly prices is for weekdays, since its sheet does not label them.
- **License and external dependencies (required):** MIT for project code; each photograph under its own recorded licence; facts are credited to their pages; no external service at run time.
