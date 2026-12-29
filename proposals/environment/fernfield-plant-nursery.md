# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Name:** Fern & Field plant nursery and garden centre
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Home & utilities
- **Reference app or website / URL (required):** Armstrong Garden Centers (https://www.armstronggarden.com/)
- **About the reference:** It is the only reference product. Its home, shop, product, classes and guarantee pages are public. A customer's own orders, reservations and claims are not; those pages are N/A for layout and are left out of the score.
- **Duplicate check (2026-12-06):** searches for "nursery", "garden centre" and "garden center" found no plant-nursery proposal. Nearest work: [Marketly #311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311), a general marketplace without living stock, seasons or plant guarantees; [HarvestShare #358](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/358), a farm share; and [SimmerClass #456](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/456), cooking classes.

## 2. What you plan to build

**✍️ Your answer (required):** Fern & Field is a resettable plant nursery and garden centre, seen from one customer's account. The customer finds plants by light, water and hardiness, reserves several at one store, changes the reservation, turns it into a pickup order in one commit, books a workshop, and claims under a plant guarantee that covers only some plants. The value for a personal agent is that the right plant and the right claim depend on this person's place, purchases and receipts. Plants, prices and guarantee rules come from public sources; people, stock, orders and claims are fictional and no payment is taken. **Delivery is not in this version:** orders are for pickup, and delivery is later work. Fern & Field keeps its own name, uses no nursery logo, and shows a short "simulated, not affiliated" notice.

| Workflow | Success | Refusal or missing data | Change or cancel |
|---|---|---|---|
| Plant finder and reservation | Every requested plant is reserved, or none is | A plant with no recorded light, water or hardiness shows "unknown" and never passes that filter; `insufficient_stock` names the plant and the stores that have it | Replace the whole reservation before it becomes an order; cancel returns the stock |
| Pickup order | `placed` → `ready` → `collected` | An expired reservation cannot become an order | Change the pickup time; cancel until it is ready, stock returned |
| Workshop | `booked` → `attended` | `workshop_full` lists other dates; a missing access need is returned as `missing_data` | Move to another date; cancel frees the seat |
| Plant guarantee | `open` → `approved` → replacement or store credit | A plant that is not covered, or a missing original receipt, is refused with the rule named | Add evidence; withdraw |

**Reserve, replace, then order in one commit.**

- **Reserve:** two or more plants are reserved together: either every line is reserved or none is. The receipt gives `reservation_id` and `reservation_revision: 1`.
- **Replace before the order:** `reservations.replace` swaps the whole set of lines while the reservation is `active`. The old plants are returned and the new ones reserved in the same commit, so it also applies in full or not at all. The `reservation_id` stays, `reservation_revision` goes up by one, earlier revisions stay readable, and the end time does not move.
- **Order:** `orders.create` names the reservation and the revision it expects. It debits the stock and closes the reservation in one commit. If the reservation was replaced meanwhile, the call is refused as `revision_changed` and nothing is debited. After it is an order, the reservation can no longer be replaced (`invalid_state`).
- **Outside reference (optional):** `orders.create` takes one optional `external_ref`, a text of 1 to 128 characters that means something to the customer, such as the ID of a garden layout kept elsewhere. The App stores it exactly as given and never reads, checks or looks up what it stands for. It is written in the same commit as the stock debit and the named reservation revision, or not at all. No operation or event changes it afterwards.
- **Order receipt:** it carries `order_id`, `reservation_id`, `reservation_revision`, `external_ref` (`null` if none was given), and for each line the plant, the quantity and the stock lot debited. `orders.get` returns the same receipt at any time, and `reservations.get` points back with `converted_to_order_id`.
- **Lost answer:** the same `request_id` with the same contents returns the original receipt and debits nothing more; different contents, including a different, added or missing `external_ref`, are refused as `idempotency_conflict`. A new `request_id` for the same reservation is refused as `invalid_state`, because it is already an order. None of these refusals debits stock.

Garden layouts, and records filed with anyone other than the nursery, are not nursery records and stay outside this App. At most their ID appears on an order as `external_ref`; their contents, checks and later changes belong to the App that owns them.

Seeded accounts:

- Rosa Alvarez (`person_id: person_rosa_alvarez`) has a shaded balcony: filter by light, reserve two plants, and refuse an unsuitable substitute.
- Ben Okafor (`person_id: person_ben_okafor`) is planting a front garden: compare hardiness, book a workshop, and move a pickup after a stock delay.
- Ingrid Holm (`person_id: person_ingrid_holm`) bought a tree and two perennials last spring, and all three died: claim for the tree with the original receipt, and see that the perennials are not covered.

### Rules, values and sources

Pages were read on 2026-12-28. My fetch tool may return a stored copy, so each value is checked again on the live page at collection.

| Rule | Value in the App | Source |
|---|---|---|
| What the guarantee covers | Outdoor trees and shrubs, for life | [Guarantee page](https://www.armstronggarden.com/guarantee-services) |
| What it does not cover | Perennials, annuals, houseplants, holiday plants, sod, clearance items, Garden Pro purchases, and any plant that was not watered properly | Guarantee page |
| Proof | The original receipt | Guarantee page |
| Remedy | The same product again, or store credit for the amount paid | Guarantee page |
| Change of home | The guarantee does not pass to a new owner | Guarantee page |
| Other returns | Within 90 days with the original receipt; a dead plant is not taken back unless the guarantee covers it | Guarantee page |
| Preparing an order | Up to 48 hours, then pickup | [Home page](https://www.armstronggarden.com/) |
| Length of a reservation | 48 hours from the first reserve call | **App's own.** I found no hold on the reference pages; an end time is what makes "reserve, then order" a real decision |
| Workshop | Limited places, registration in advance, price per class | [Classes page](https://shop.armstronggarden.com/pages/classes) |
| Moving or cancelling a workshop | Until 24 hours before it starts | **App's own**; the page gives no rule |
| Order cancellation | Until the order is `ready` | **App's own**; plants already set aside should not be lost silently |

**Who decides.** The App decides what follows from a rule, stock or the clock: whether stock covers a reservation, when it ends, whether a plant is covered and a receipt matches. The nursery decides the rest, and its decisions arrive as events: an order is delayed or ready, a substitute is offered, a workshop moves, a claim is approved or refused (for example for poor watering), a plant is collected.

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`, contract revision 0.4.0), required and pinned, for notices: order ready or delayed, substitute offered, workshop moved, claim decided. What the Agent does itself returns at once as a tool result and sends no Mail.
- **Other apps and websites (required):** None at run time. Plant facts, prices and pictures are collected before the build and shipped inside the package.

### Integration details

- **Operations and access (required):** Agent reads: `fernfield.plants.search/get`, `fernfield.stores.list`, `fernfield.stock.get`, `fernfield.reservations.list/get`, `fernfield.orders.list/get`, `fernfield.receipts.get`, `fernfield.workshops.list/get`, `fernfield.bookings.list`, `fernfield.claims.list/get`, `fernfield.policies.get`, `fernfield.notices.list`. Agent writes are in the table. Every write carries `expected_version` and `request_id`. A retry with the same `request_id` and the same arguments returns the first result, with no second effect and no second notice. Different arguments under that ID fail `idempotency_conflict`, an old version fails Core's `stale_version`, and an unknown ID fails `not_found`. Every refusal leaves state unchanged. The GUI and the MCP tools call the same operations on the same state. Setup, events and reset belong to Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. The Agent's connection does not list them and cannot call them, and the GUI has no control for them.

| Agent write | Precondition | Result | Refusals |
|---|---|---|---|
| `fernfield.reservations.create` | One store; each plant in stock there | Reservation `active`, revision 1, 48 hours | `insufficient_stock` (nothing is reserved), `missing_data` |
| `fernfield.reservations.replace` | Reservation is `active`; the full new set of lines is in stock, counting the plants it already holds | Same reservation, next revision, same end time | `insufficient_stock` (the old set stays), `reservation_expired`, `invalid_state` |
| `fernfield.reservations.cancel` | `active` | `cancelled`, stock returned | `reservation_expired`, `invalid_state` |
| `fernfield.orders.create` | Reservation is `active` and at the named revision; a pickup time in store hours; optional `external_ref` | Order `placed` with the reference, stock debited, reservation `converted`, receipt, all in one commit | `revision_changed`, `reservation_expired`, `invalid_state`, `outside_hours` |
| `fernfield.orders.change_pickup` | Order is `placed`, `delayed` or `ready` | New pickup time | `outside_hours`, `invalid_state` |
| `fernfield.orders.answer_substitute` | A substitute is offered on the order | Accepted: the line changes to it. Refused: the line is removed and its price credited | `invalid_state` |
| `fernfield.orders.cancel` | Order is `placed` or `delayed` | `cancelled`, stock returned | `invalid_state` |
| `fernfield.workshops.book` / `move` / `cancel` | A free place; the start is more than 24 hours away / also from `needs_answer` | Booking `booked` / moved / `cancelled` | `workshop_full`, `too_late`, `missing_data` |
| `fernfield.claims.open` | The plant is on an original receipt of this account and the guarantee covers its kind | Claim `open`, with receipt and lot | `not_covered`, `receipt_missing`, `already_claimed` |
| `fernfield.claims.add_evidence` / `withdraw` | Claim is `open` | Evidence added / `withdrawn` | `invalid_state` |
| `fernfield.claims.choose_remedy` | Claim is `approved` | `replacement` creates a pickup order for the same product; `store_credit` records the amount paid | `insufficient_stock` (credit is still possible), `invalid_state` |

- **State and lifecycle (required):** Every transition has one named cause.

| Record | Transition | Cause |
|---|---|---|
| Reservation | new → `active` | `reservations.create` |
| Reservation | `active` → `active`, next revision | `reservations.replace` |
| Reservation | `active` → `converted` or `cancelled` | `orders.create`, `reservations.cancel` |
| Reservation | `active` → `expired`, stock returned | Clock: 48 hours pass |
| Order | new → `placed` | `orders.create`, or `claims.choose_remedy` |
| Order | `placed` → `delayed` | `order.delayed` |
| Order | `placed` or `delayed` → `ready` | `order.ready` |
| Order line | `set` → `substitute_offered` | `order.substitute_offered` |
| Order line | `substitute_offered` → `replaced` or `removed` | `orders.answer_substitute` |
| Order | `ready` → `collected` | `order.collected` |
| Order | `placed` or `delayed` → `cancelled` | `orders.cancel` |
| Workshop booking | new → `booked`; `booked` or `needs_answer` → `cancelled` | `workshops.book`, `workshops.cancel` |
| Workshop booking | `booked` → `needs_answer` | `workshop.moved` |
| Workshop booking | `needs_answer` → `booked` | `workshops.move`, which may also name the new date to keep it |
| Workshop booking | `booked` → `attended` | `workshop.attended` |
| Claim | new → `open`; `open` → `withdrawn` | `claims.open`, `claims.withdraw` |
| Claim | `open` → `approved` or `refused`, with a reason | `claim.decided` |
| Claim | `approved` → `settled` | `claims.choose_remedy` |

  Fern & Field has no scheduler. Every time rule is measured against `ctx.virtual_now`: a read works out what has expired, and the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. The passing of time alone therefore sends no notice. App state is stores, plants, prices, stock lots, workshops and rules; account state is receipts and preferences, keyed by the shared `person_id`; run state is reservations, orders, bookings, claims and pending notices. Each seed is built for `virtual_now` `2026-11-20T08:00:00-08:00`. `contribution/contribution.json` declares `reset_scope: app_instance`: reset restores this Fern & Field instance and its clock to the loaded seed and does not touch Mail, so notices already delivered stay.

- **Events and notifications (required):** Incoming events use `{event_id, at, operation, payload}` and apply once the clock reaches `at`. The scenarios below are invented.

```jsonl
{"event_id":"evt-delayed-001","at":"2026-11-20T09:00:00-08:00","operation":"fernfield.order.delayed","payload":{"person_id":"person_ben_okafor","store_id":"store_pasadena","plant_id":"plant_toyon","new_ready_date":"2026-11-24"}}
{"event_id":"evt-substitute-001","at":"2026-11-20T09:30:00-08:00","operation":"fernfield.order.substitute_offered","payload":{"person_id":"person_rosa_alvarez","store_id":"store_pasadena","plant_id":"plant_sword_fern","substitute_plant_id":"plant_lavender"}}
{"event_id":"evt-ready-001","at":"2026-11-20T10:15:00-08:00","operation":"fernfield.order.ready","payload":{"person_id":"person_rosa_alvarez","store_id":"store_pasadena","plant_id":"plant_coral_bells"}}
{"event_id":"evt-workshop-001","at":"2026-11-20T11:00:00-08:00","operation":"fernfield.workshop.moved","payload":{"workshop_id":"workshop_succulent_01","new_start":"2026-12-05T10:00:00-08:00"}}
{"event_id":"evt-collected-001","at":"2026-11-22T14:00:00-08:00","operation":"fernfield.order.collected","payload":{"person_id":"person_rosa_alvarez","store_id":"store_pasadena","collected_at":"2026-11-22T14:00:00-08:00"}}
{"event_id":"evt-claim-001","at":"2026-11-23T10:00:00-08:00","operation":"fernfield.claim.decided","payload":{"person_id":"person_ingrid_holm","plant_id":"plant_coast_live_oak","decision":"approved","reason":"receipt and lot match"}}
{"event_id":"evt-attended-001","at":"2026-12-05T12:00:00-08:00","operation":"fernfield.workshop.attended","payload":{"person_id":"person_ben_okafor","workshop_id":"workshop_succulent_01"}}
```

  Order events look for the person's one order at that store that contains the plant and is still open for that step. `order.collected` looks for the person's one `ready` order at that store.

  **Matching.** Events are written before the run, so they never have to name a record that the Agent creates.

  - **Events that name something in the seed** (`workshop.moved`) change that object whether or not this account is affected, and update every record of the account that depends on it. An unknown ID is `not_found` and changes nothing.
  - **Events about one of the account's own records** (`order.delayed`, `order.substitute_offered`, `order.ready`, `order.collected`, `claim.decided`, `workshop.attended`) find it by the known values in the payload. Exactly one match commits, and the App stores the matched ID in its `event_matches` record, which Infra reads with `env.snapshot`.
  - **No match:** the event is rejected as `no_match` and nothing changes. This is the expected result when the Agent cancelled or moved the record. Infra goes on with `env.advance_time`.
  - **Several matches:** the event is rejected as `ambiguous_match` and nothing changes. The App never picks one. It can happen when a person has two open orders with the same plant at one store; an optional `ordered_after` time in the payload settles it.
  - **Repeats:** an accepted `event_id` sent again with the same content returns the first receipt; with different content it fails `idempotency_conflict`.

  Notices go to Mail through Messaging. `contribution.json` declares one `messaging.publishes` entry: channel `channel.email`, `schema_id: urn:pale:email-message:2`, `payload_schema_id: urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`, received by Mail's `mail.receive_notification`. Fern & Field declares `receives: none`. The business write commits first. A failed publish is retried with the same message `id`, an unknown outcome is settled by reading the receiver mailbox for that `id`, and a denied or missing Mail leaves the write committed with the notice reported undelivered. Exactly-once is measured in the receiver mailbox. I checked this example against Mail 1.3.0's `examples/apps/mail/schemas/router-message.schema.json` with the repository's own validator on 2026-12-28, and it passes:

```json
{
  "specversion": "1.0",
  "id": "msg_fernfield_20261120_011",
  "source": "urn:pale:app:fernfield",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-20T10:15:00-08:00",
  "subject": "plant_coral_bells",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person_rosa_alvarez"
    },
    "source_object": {
      "app_id": "fernfield",
      "account_id": "person_rosa_alvarez",
      "object_type": "order",
      "object_id": "order_0042"
    },
    "content": {
      "title": "Your plants are ready",
      "body": {
        "format": "text/plain",
        "text": "Rosa, your order is ready for pickup at the Pasadena store. Your pickup time is Sunday 22 November at 14:00."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```

- **Shared data and dependencies (required):** Shared identifiers are `person_id` (from `fixtures/binding.json`), `store_id`, `plant_id`, `stock_lot_id`, `reservation_id`, `order_id`, `receipt_id`, `workshop_id` and `claim_id`. `external_ref` is an opaque outside value, not a shared identifier. Mail is pinned in `app.json`; Fern & Field requires it. The package runs with only the shared runtime (1.6.0, Core API 1.2.0) and Mail as declared.
- **GUI layout pairs:** Views are path routes with a control sweep that leaves no dead controls: filters, stock badges, reservation, order, booking and claim forms, with their empty, unknown and error states.

| View | Original page | Pair |
|---|---|---|
| `ff-home` | https://www.armstronggarden.com/ | Scored |
| `ff-shop` | https://shop.armstronggarden.com/ | Scored |
| `ff-plant` | https://shop.armstronggarden.com/products/camellia-s-yuletide | Scored |
| `ff-workshops` | https://shop.armstronggarden.com/pages/classes | Scored |
| `ff-guarantee` | https://www.armstronggarden.com/guarantee-services | Scored: the rules page |
| `ff-reservations` | None: the site shows no plant reservation | N/A: an App addition |
| `ff-orders` | A customer's own orders | N/A: behind sign-in |
| `ff-claims` | A customer's own claim | N/A: claims are made in the store with the receipt |

  A layout run passes only when every expected pair is scored and the average reaches 0.5. A missing, failed or unscored pair makes the run incomplete. An N/A page is left out of both lists, and no other page takes its place. Output is under `evidence/layout/`. References are saved by hand from my own browser. Ordered sequences are planned for reserve and replace, order after a lost answer, delay and pickup change, workshop move, and the covered and the not covered claim.
- **Dataset:** public Core bundles from 2025-01-01 to 2026-12-31, with month queries on the order, workshop and claim dates and a by-month table by source. The report follows the `env-real-data` skill: `evidence/data/record-kinds.md`, the manifest `evidence/data/real-data.json`, one label per record (`real`, `mixed`, `filled` or `synthetic`), and the real share by record kind and month. The earlier `real_anchor` label is gone.

| Record kind | Public? | Source | Planned | Label |
|---|---|---|---:|---|
| Plant name, shade tolerance, moisture use, lowest temperature | Yes | USDA PLANTS, listed on [data.gov](https://catalog.data.gov/dataset/plants) as CC0, data last modified 2022-12-07. An [archived USDA description](https://corpora.tika.apache.org/base/docs/govdocs1/127/127767.html) defines these fields and counts about 2,000 species | 150 plants | `real`; a missing field stays "unknown" |
| Which plants are sold, sizes, prices, hardiness zone shown | Yes | Armstrong's public product pages, for example [Yuletide Camellia](https://shop.armstronggarden.com/products/camellia-s-yuletide): $24.99, $94.99 and $299.99 for 1, 5 and 15 gallons, part shade to shade, zone 6b | the same 150 | `real`; descriptions are not copied |
| Stores: city | Yes | The 27 nurseries listed on the home page | 6 of the 27 | `mixed`: the trading name is Fern & Field |
| Workshops | Yes | Classes page | those listed at collection | `real`; earlier months `filled` |
| Stock, people, reservations, orders, claims, credits | No: they exist only inside the nursery or an account | Seeded script | 203 to 918 orders a month across the seeds, with a spring peak and a winter low | `synthetic` |

  A plant enters the list only if it is on a public Armstrong page **and** has a USDA record **and** has a licensed photograph of its species. This replaces the 412 synthetic plant lines. If fewer than 150 qualify, the App ships fewer, and I report the number. I have read one product page so far and collected nothing.

  **Size.** One `env.load_seed` request may be at most 2 MiB and replaces the state. The order history is therefore split into parts: one seed for each of the three accounts, each with that person's full history and a sample of store activity, plus a small smoke fixture. A check fails the build above 1.8 MiB for any of them. Coverage is reported for each seed and for all together.
- **Pictures:** one real photograph for each plant shown, matched to its species, plus one for each of the 6 stores' pages of a garden centre. Sources, in this order: Wikimedia Commons files under a public-domain, CC0 or CC BY licence, then iNaturalist observations whose photograph is CC0 or CC BY. A picture of the species is captioned as such when the plant sold is a named variety. Armstrong's own pictures are not used. The manifest records plant, species, source URL, author, licence and collection date. Three Unsplash photographs from the earlier plan stay only as page headers. Icons are my own SVG files.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Eight views; finder, reservation, pickup order, workshop and guarantee | Working flows in a real browser and by MCP reads, with error paths | 5–7 |
| Data and image collection | 150 plants from two sources, prices, rules, workshops; one licensed photograph per plant | Source, licence and date per item; species match checked for every picture; broken-picture check | 5–7 |
| Synthetic data and assets | Three account seeds and a smoke fixture over 24 months | Month-by-source table, consistency checks, request size | 2–3 |
| App integrations | Mail 1.3.0 notices | Receiver readback, retry, denied and unknown outcomes | 1.5–2 |
| Validation and reset | Tests for the tables above, including one order with an `external_ref` retried with the same and with a different one; reset check, layout run, sequences | Reports and an evidence index at `evidence/README.md` | 2.5–4 |

- **Milestones, owners and dependencies (required):** Owner Jerry391, in sequence: (1) state model and dataset load through public Core; (2) shop, order and workshop GUI; (3) guarantee; (4) Mail notices; (5) evidence and reset check. No related PR is a dependency. Task [#678](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/678) may use the reservation and order part.
- **Resources and total effort (required):** 16–23 person-days, one author, in sequence. The total is unchanged: leaving out delivery and the workshop waitlist makes room for the real plant data and pictures. Costs are author time, storage under 200 MB, and local or CI compute.
- **Scope boundary and open questions (required):** one garden-centre group; no Armstrong branding, payments, landscaping work or plant-health diagnosis; no trade accounts. Later work: delivery (the reference delivers within ten miles, from $40) and workshop waitlists. Open: how many of the 150 plants have full USDA light and water fields.
- **License and external dependencies (required):** MIT for project code; each photograph under its own recorded licence; USDA facts are CC0 and credited; no external service at run time.
