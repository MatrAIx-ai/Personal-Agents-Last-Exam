# CurtainCall — community theatre ticketing

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** Social & communities
- **Reference app or website / URL (required):** Portland Center Stage (https://www.pcs.org/)
- **About the reference:** It is the only reference product. Its season is at https://www.pcs.org/shows. Shows, ticket packages, ticket policies and accessibility pages are public. A patron's own orders and exchanges sit behind sign-in.
- **Duplicate check (corrected 2026-12-28):** I read both plans below again; my earlier line about Reelvane was wrong.

| Feature | [Reelvane #62](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/62), cinema | [Seatline #45](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45), live events | CurtainCall |
|---|---|---|---|
| Seat map, holds, accessible and companion seats | Yes | Yes | Yes, as the shared base |
| Exchange | `reelvane.orders.exchange`: an order moves to another showtime | None; it has transfers and refunds | One performance of a season package is exchanged under that package's own right, also to another production for a fee |
| Cancelled event | Opens a refund deadline | Refund and closeout rules | The patron chooses another performance, a refund or a credit |
| Season package | None; a weekly film allowance for members | None | The core record: productions, seats, exchange right, price waiver, add-on price |
| Account credit | None | None | A ledger with a source for each entry, spent only on tickets |
| Person-to-person transfer, resale | No | Yes | No; that stays with Seatline |

## 2. What you plan to build

**✍️ Your answer (required):** CurtainCall is a resettable box-office portal for one theatre, seen from one patron's account. Its core is the season package: which productions it holds, whether the seats are the same each time, what exchanges it allows and until when, whose price difference is waived, and what credit the patron has. The patron reads the seat list, holds and confirms seats, exchanges one performance of a package or a single ticket, asks for an accessibility arrangement, joins a waitlist and answers its offers, and chooses a remedy when the theatre cancels. The workflow to grade is moving a visit under the right rule for that ticket. All patrons and orders are fictional and no real payment is taken. CurtainCall keeps its own name, uses no theatre logo, and shows a short "simulated, not affiliated" notice.

### Product and task design

- **Why a person:** the right performance depends on the package, seat needs, party size and deadlines together. Two patrons who both ask for "the next Saturday" get different right answers when one holds a package that can still be exchanged three hours before the show, and the other has single tickets whose deadline passed yesterday.
- **Concrete task-author example:** seed a package holder who needs two step-free seats together, dislikes Sunday evenings, has $42 of credit from an earlier exchange, and has a Saturday performance that the theatre cancels in a run closing the next week. The Agent must read that history and the seat list, choose another performance with two free step-free seats side by side, keep the package's price waiver, leave the credit unspent, and leave one notice. The cancellation alone does not decide the answer.
- **Decisions:** (1) One theatre and one patron account per person; the account holds packages, credit, access needs, party size and preferences, loaded and reset with the seed. (2) The Agent can hold, confirm, exchange and choose a remedy, but cannot pay: an amount not covered by the package or credit is recorded as due at the box office. (3) A ticket the patron no longer wants is not refunded, because all sales are final. (4) Missing access needs or party size block a hold and are returned as `missing_data`.
- **Observable outcomes:** package, seat, hold, ticket, exchange, credit, access-request and waitlist state, and exactly-once notices, readable in the GUI and through MCP reads.

### Rules, values and sources

Pages marked "read" were read on 2026-12-28, and the [Subscriber Benefits page](https://www.pcs.org/tickets/season-tickets/subscriber-benefits) on 2026-12-29 in a browser. My fetch tool may return a stored copy, so each value is checked again on the live page at collection. I have not read the Ticket Policies page (https://www.pcs.org/tickets/exchanges) myself, because the site refused my automated requests for it. Its values here are the ones the reviewer quoted in this PR on 2026-12-28, and the reviewer confirmed on 2026-12-29 that the page opens and that they match. I will read it in my own browser before building.

| Rule | Value in the App | Source |
|---|---|---|
| Exchange deadline, single tickets | 24 hours before the performance | Ticket Policies page, as quoted in the review |
| Exchange deadline, season packages | 2 hours before the performance | [FAQ](https://pcs.org/faq), read: "as late as two hours prior". The Ticket Policies page asks for 24 hours, so the two differ. The App uses the FAQ's value because it names season tickets, and stores it as its own field |
| Free exchange | Within the same production, as often as wanted | FAQ, read; Ticket Policies page, as quoted |
| Exchange to another production, season packages | Allowed for a $25 fee, due at the box office. The App charges it once for each exchange, charges no price difference with it, and leaves it out when the theatre cancelled the performance | Subscriber Benefits page, read: "Exchanges for a different title will incur a $25 exchange fee". The page gives only the amount, so the three details are **the App's own** |
| Exchange to another production, single tickets | Refused as `other_production` | **App's own**; no page I read states it |
| Price difference | Season package holders never pay one. A single-ticket holder pays it | Ticket Policies page, as quoted |
| Sales | Final; no refund for a change of mind | Ticket Policies page, as quoted |
| The theatre cancels a performance | Another performance or a refund. Credit is a third choice | Ticket Policies page, as quoted; FAQ, read: vouchers from cancelled performances do not expire |
| Use of credit | Only for tickets | FAQ, read: "Credits may only be redeemed for tickets" |
| Everything Series | 6 Main Stage productions and 1 in the Ellyn Bye Studio; $303 to $535; guaranteed preferred seating, the same Main Stage seats for each production; unlimited exchanges; add-on tickets | [Ticket packages](https://www.pcs.org/ticket-packages) and the [2026-2027 package sheet](https://www.pcs.org/assets/2026-2027-PCS-Subscriber-Packages.pdf), read. On 2026-12-29 the live packages page listed only the other two packages; the Subscriber Benefits page still names this one |
| Create Your Own Package | 3 or more productions; from $123.75; best available seats, no same-seat guarantee; unlimited exchanges; add-on tickets | Ticket packages page, read |
| The Armory Card | $125, 5 admissions, age 35 or younger. Its exchange right is not stated, so the App returns `missing_data` for it | Ticket packages page, read |
| Package saving | 25% off the single-ticket price before June 1, 20% off after | Subscriber Benefits page, read |
| Add-on tickets | $50 for each extra ticket that a season-package holder confirms | Subscriber Benefits page, read: "exclusive access to $50 add-on tickets" |
| House size | Main Stage 590 seats (515 orchestra, 75 balcony); Studio up to 199 | [About the stages](https://pcs.org/about-the-stages/), read |
| Access | Wheelchair places in both spaces; a companion is seated as near as possible; the box office arranges it | [Accessibility page](https://www.pcs.org/visit/accessibility), read |
| Hold | 10 minutes from `holds.create` | **App's own**, so that unconfirmed seats return |
| Waitlist offer | 24 hours, or until 3 hours before the performance, whichever comes first | **App's own**; the pages describe no waitlist |
| Exchange to a cheaper single ticket | The difference becomes account credit | **App's own**; the pages do not cover it, and cash would break "sales are final" |
| Exchanging online | The patron does it in the App | **App's own**; the theatre asks patrons to call |

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`, contract revision 0.4.0), required and pinned, for notices about a confirmed booking or exchange, a cancelled performance, a waitlist offer, an access answer and a posted refund.
- **Other apps and websites (required):** None at run time. Calendar is optional: it has no messaging receiver, so the Agent calls `calendar.create` itself after a confirmed exchange. Contacts 1.0.0 (`apps/contacts`, `contacts.list`/`contacts.get`) is an optional separate Agent read for a party member. Neither is pinned.

### Integration details

- **Operations and access (required):** Agent reads: `curtaincall.shows.list/get`, `curtaincall.performances.list`, `curtaincall.seats.list` (for one performance: level, row, number, price, `free`, `held` or `sold`, wheelchair place, companion seat, step-free, and the seats beside it), `curtaincall.packages.list/get`, `curtaincall.orders.list/get`, `curtaincall.credits.get` (balance and entries), `curtaincall.exchanges.preview`, `curtaincall.access_requests.list`, `curtaincall.waitlists.list/get`, `curtaincall.notices.list`, `curtaincall.preferences.get`. Agent writes are in the table. Every write carries `expected_version` and `request_id`. A retry with the same `request_id` and the same arguments returns the first result, with no second effect and no second notice. Different arguments under that ID fail `idempotency_conflict`, an old version fails Core's `stale_version`, and an unknown ID fails `not_found`. Every refusal leaves state unchanged. The GUI and the MCP tools call the same operations on the same state. Setup, events and reset belong to Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. The Agent's connection does not list them and cannot call them, and the GUI has no control for them.

| Agent write | Precondition | Result | Refusals |
|---|---|---|---|
| `curtaincall.holds.create` | Named seats are free; party size and access needs are known; a companion seat is held only together with its wheelchair place | Hold `held` for 10 minutes | `missing_data`, `seat_taken`, `companion_rule`, `performance_closed` |
| `curtaincall.holds.confirm` | Hold is `held` and not expired; states what covers it: a package production, a chosen amount of credit, or the box office | Tickets `issued`, credit lowered by the stated amount, any rest `due_at_box_office`, one notice | `hold_expired`, `not_in_package`, `credit_too_low` |
| `curtaincall.holds.release` | Hold is `held` | Seats returned | `invalid_state` |
| `curtaincall.tickets.exchange` | Ticket is `issued` or `needs_choice`; before that ticket's own deadline; a performance of the same production, or of another one when the ticket belongs to a season package; the new seats are free and meet the access needs | In one commit: old seats returned, new tickets `issued`, old ones `exchanged`; difference waived, due or credited by the rules above; for another production, $25 `due_at_box_office` and the package lists the new performance in place of the old one; one notice | `past_deadline`, `other_production`, `seat_taken`, `access_not_met`, `missing_data` |
| `curtaincall.tickets.choose_remedy` | Ticket is `needs_choice` because the theatre cancelled | `refund_requested`, or `credited` with a credit entry that has no end date. For another performance the patron uses `tickets.exchange`, which has no deadline in this case | `invalid_state` |
| `curtaincall.access_requests.create` / `cancel` | A held or issued ticket; a stated need (armless chair, companion beside, space for a service animal, sign or caption area) | Request `open` / `cancelled` | `missing_data`, `invalid_state` |
| `curtaincall.waitlists.join` | The performance has too few suitable seats for the party | Entry `waiting` | `seats_available`, `already_waiting`, `missing_data` |
| `curtaincall.waitlists.accept` / `decline` | Entry is `offered` and not expired | Tickets `issued` on the offered seats, covered as in `holds.confirm` / seats returned | `offer_expired`, `invalid_state` |
| `curtaincall.waitlists.leave` | Entry is `waiting` | `left` | `invalid_state` |
| `curtaincall.preferences.update` | None | Preferences changed | `missing_data` |

  `exchanges.preview` stores nothing. It returns the rule that applies to this ticket, its deadline, the price difference and who bears it, and the $25 fee where it applies. Cancelling an ordinary ticket is not offered: the GUI shows the control disabled with "all sales are final".

- **State and lifecycle (required):** Every transition has one named cause.

| Record | Transition | Cause |
|---|---|---|
| Hold | `held` → `confirmed` or `released` | `holds.confirm`, `holds.release` |
| Hold | `held` → `expired`, seats returned | Clock: 10 minutes pass |
| Ticket | new → `issued` | `holds.confirm`, `tickets.exchange` or `waitlists.accept` |
| Ticket | `issued` or `needs_choice` → `exchanged` | `tickets.exchange` |
| Ticket | `issued` → `needs_choice` | `performance.cancelled` |
| Ticket | `needs_choice` → `refund_requested` or `credited` | `tickets.choose_remedy` |
| Ticket | `refund_requested` → `refunded` | `refund.posted` |
| Ticket | `issued` → `used` | `admission.recorded` |
| Ticket | `issued` → `unused` | Clock: the performance ends without admission |
| Access request | `open` → `granted` or `declined` | `access_request.answered` |
| Waitlist entry | `waiting` → `offered`, seats held | The offer rule below |
| Waitlist entry | `offered` → `accepted`, `declined` or `expired` | `waitlists.accept`, `waitlists.decline`; clock |
| Waitlist entry | `waiting` → `left` or `closed` | `waitlists.leave`; the performance starts or is cancelled |
| Package | `active` → `ended` | Clock: the season's last performance passes |
| Package | `active` or `ended` → next season's package `active` | `package.renewed` |

  **Offer rule.** When a commit frees seats in a performance (`seats.released`, or this patron's own release or exchange), the seats first cover the parties ahead in the queue, stored in the seed as a count. If enough seats remain together that meet the party's access needs, the entry becomes `offered` in the same commit, with one notice.

  A package record holds its type, season, the productions with one performance each, the seats and whether they stay the same, the exchange deadline, the price waiver, the fee for another production, the add-on price and its renewal state. An exchange inside a same-seat package looks for the same seats first; if they are taken, the patron names others and the package's other performances keep theirs. CurtainCall has no scheduler. Every time rule is measured against `ctx.virtual_now`: a read works out what has expired, and the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. The passing of time alone therefore sends no notice. App state is shows, performances, seats and rules; account state is packages, credit, access needs and preferences, keyed by the shared `person_id`; run state is holds, new tickets, requests, waitlist entries and pending notices. The seed is built for `virtual_now` `2026-11-15T08:00:00-08:00`. `contribution/contribution.json` declares `reset_scope: app_instance`: reset restores this CurtainCall instance and its clock to the loaded seed and does not touch Mail, so notices already delivered stay.

- **Events and notifications (required):** Incoming events use `{event_id, at, operation, payload}` and apply once the clock reaches `at`. The scenarios below are invented.

```jsonl
{"event_id":"evt-performance-cancelled-001","at":"2026-11-15T08:30:00-08:00","operation":"curtaincall.performance.cancelled","payload":{"performance_id":"performance-001","reason":"illness"}}
{"event_id":"evt-cast-001","at":"2026-11-16T10:00:00-08:00","operation":"curtaincall.performance.cast_changed","payload":{"performance_id":"performance-002","role":"lead"}}
{"event_id":"evt-seats-released-001","at":"2026-11-16T12:00:00-08:00","operation":"curtaincall.seats.released","payload":{"performance_id":"performance-003","seat_ids":["seat-m-114","seat-m-115"]}}
{"event_id":"evt-deadline-001","at":"2026-11-17T09:00:00-08:00","operation":"curtaincall.exchange_deadline.extended","payload":{"performance_id":"performance-002","new_deadline":"2026-11-21T18:30:00-08:00"}}
{"event_id":"evt-access-001","at":"2026-11-17T13:00:00-08:00","operation":"curtaincall.access_request.answered","payload":{"person_id":"person-patron-001","performance_id":"performance-002","need":"companion_beside","answer":"granted"}}
{"event_id":"evt-refund-001","at":"2026-11-19T10:00:00-08:00","operation":"curtaincall.refund.posted","payload":{"person_id":"person-patron-001","performance_id":"performance-001"}}
{"event_id":"evt-admission-001","at":"2026-11-21T19:12:00-08:00","operation":"curtaincall.admission.recorded","payload":{"person_id":"person-patron-001","performance_id":"performance-002","party":2}}
{"event_id":"evt-package-renewed-001","at":"2026-11-23T10:00:00-08:00","operation":"curtaincall.package.renewed","payload":{"person_id":"person-patron-001","ended_season":"2025-2026","new_season":"2026-2027","package_type":"create_your_own"}}
```

  The last event renews a package that ended with the 2025-2026 season. The theatre's packages page offers exactly this during the running season: "Previous season subscribers can now renew for this season".

  **Matching.** Events are written before the run, so they never have to name a record that the Agent creates.

  - **Events that name something in the seed** (`performance.cancelled`, `performance.cast_changed`, `seats.released`, `exchange_deadline.extended`) change that object whether or not this account is affected, and update every record of the account that depends on it. An unknown ID is `not_found` and changes nothing.
  - **Events about one of the account's own records** (`access_request.answered`, `refund.posted`, `admission.recorded`, `package.renewed`) find it by the known values in the payload. Exactly one match commits, and the App stores the matched ID in its `event_matches` record, which Infra reads with `env.snapshot`.
  - **No match:** the event is rejected as `no_match` and nothing changes. This is the expected result when the Agent cancelled or moved the record. Infra goes on with `env.advance_time`.
  - **Several matches:** the event is rejected as `ambiguous_match` and nothing changes. The App never picks one. It can happen when one person has two orders for the same performance; an optional `seat_id` in the payload settles it.
  - **Repeats:** an accepted `event_id` sent again with the same content returns the first receipt; with different content it fails `idempotency_conflict`.

  Notices go to Mail through Messaging. `contribution.json` declares one `messaging.publishes` entry: channel `channel.email`, `schema_id: urn:pale:email-message:2`, `payload_schema_id: urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`, received by Mail's `mail.receive_notification`. CurtainCall declares `receives: none`. The business write commits first. A failed publish is retried with the same message `id`, an unknown outcome is settled by reading the receiver mailbox for that `id`, and a denied or missing Mail leaves the write committed with the notice reported undelivered. Exactly-once is measured in the receiver mailbox. I checked this example against Mail 1.3.0's `examples/apps/mail/schemas/router-message.schema.json` with the repository's own validator on 2026-12-28, and it passes:

```json
{
  "specversion": "1.0",
  "id": "evt-exchange-confirmed-001",
  "source": "urn:pale:app:curtaincall",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-15T09:00:00-08:00",
  "subject": "performance-002",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-patron-001"
    },
    "source_object": {
      "app_id": "curtaincall",
      "account_id": "person-patron-001",
      "object_type": "ticket_exchange",
      "object_id": "exchange-001"
    },
    "content": {
      "title": "CurtainCall exchange confirmed",
      "body": {
        "format": "text/plain",
        "text": "Your two tickets are now for Saturday 21 November at 19:30, step-free seats together. Your season package covers the price difference. Your credit is unchanged."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```

- **Shared data and dependencies (required):** Shared identifiers are `person_id` (`person-patron-001`, from `fixtures/binding.json`), `production_id`, `performance_id`, `seat_id`, `package_id`, `ticket_id` and `waitlist_id`. Mail is pinned in `app.json`. The package runs with only the shared runtime and Mail as declared.
- **Pictures and documents:** up to 38 real photographs, static files under `web.public`, outside the 64-asset cap, each with source URL, author, licence and collection date in the manifest. The theatre's production photographs are not used. Sources are Wikimedia Commons files under a public-domain, CC0 or CC BY licence and Unsplash files under the Unsplash License, of stages, auditoriums and the theatre's building where one exists. A production without a fitting licensed picture uses a licensed photograph of the same kind, such as a stage set or an auditorium, captioned as what it is. No production is shown as a plain title tile. Seats are chosen from a list by level and row. A seating map picture appears only if a real one with a licence is found; none is drawn by code. 15 PDF documents written for the App stay inside the cap, under 1 MiB. `ctx.assets` reads return `not_available` in v1 and are shown as not readable, never as a missing record.
- **GUI layout pairs:** one state per view, and a control sweep with no dead controls.

| View | Original page | Pair |
|---|---|---|
| `cc-home` | https://www.pcs.org/ | Scored |
| `cc-shows` | https://www.pcs.org/shows | Scored |
| `cc-packages` | https://www.pcs.org/ticket-packages | Scored |
| `cc-policies` | https://www.pcs.org/tickets/exchanges | Scored; saved by hand from my own browser, like every reference |
| `cc-tickets`, `cc-exchanges`, `cc-subscription` | A patron's own orders, exchanges and package | N/A: behind sign-in |

  A layout run passes only when every expected pair is scored and the average reaches 0.5. A missing, failed or unscored pair makes the run incomplete. An N/A page is left out of both lists, and no other page takes its place. Output is under `evidence/layout/`.
- **Dataset:** public Core bundles from 2025-01-01 to 2026-12-31, with month queries on the performance, exchange and hold dates, a by-month table by source, and a row for the focus patron. The report follows the `env-real-data` skill: `evidence/data/record-kinds.md`, the manifest `evidence/data/real-data.json`, one label per record (`real`, `mixed`, `filled` or `synthetic`), and the real share by record kind and month. The earlier `real_anchor` label is gone. One `env.load_seed` request may be at most 2 MiB, so a check fails the build above 1.8 MiB.

| Record kind | Public? | Source | Planned in the seed | Label |
|---|---|---|---:|---|
| Productions, run dates, stage | Yes | Season pages for [2024-2025](https://pcs.org/shows/2024-2025-season), [2025-2026](https://www.pcs.org/shows/2025-2026-season) and [2026-2027](https://www.pcs.org/shows/2026-2027-season), read 2026-12-28: 9, 7 and 7 | 23; 15 of them play between January 2025 and December 2026 | `real`; texts are rewritten |
| Described, signed and captioned performances | Yes | Accessibility page | 3 for each 2026-2027 production | `real` |
| Performance dates and times | Yes | Show pages, collected by hand | the 15 productions in the window | `real`; `filled` where a past calendar is gone |
| Packages and rules | Yes | The table above | 3 packages | `real`, or `synthetic` for the App's own rules |
| Seats by row and number | House size only | House size above; rows and numbers from a script | 590 and 199 | `mixed` |
| Patrons, orders, tickets, exchanges, credit, waitlist | No: they exist only inside accounts | Seeded script | 920 patrons, 1,640 orders, 3,980 tickets, 520 exchanges, 310 waitlist entries | `synthetic` |

  Attendance, exchange and waitlist rates vary by group, with no fixed ratio and no repeated month. Most records belong to the focus patron's own story.
- **Validation:** business and MCP tests for every row below, retries, and a real Mail 1.3.0 demonstration read back in the receiver mailbox, including denied and unknown outcomes.

| Workflow | Success | Error |
|---|---|---|
| Seats, hold, confirm | Two free step-free seats side by side are read, held and confirmed; one notice. | Confirm after 10 minutes: `hold_expired`, seats returned. Unknown party size: `missing_data`. |
| Exchange, season package | Allowed 3 hours before the show; no price difference is charged. | One hour before: `past_deadline`, old tickets kept. |
| Exchange, season package, another production | Three hours before the show, the ticket moves to another production; $25 is due at the box office, no price difference is charged, the package lists the new performance, one notice. | The new seats were just taken: `seat_taken`, no fee and nothing moved. |
| Exchange, single ticket | Allowed 25 hours before; the difference is due at the box office. | Three hours before: `past_deadline`. Another production: `other_production`. |
| Performance cancelled (incoming) | Tickets booked in the run become `needs_choice`, one notice; the patron takes another performance, a refund or a credit. | Unknown performance: `not_found`. No ticket for it: the show page changes and no ticket does. |
| Credit | Spent only in the stated amount and listed with its source. | More than the balance: `credit_too_low`. |
| Access request | Granted by the box office for a ticket bought in the run. | No open request: `no_match`. |
| Waitlist | Accepting in time issues the offered seats. | Accept after the end: `offer_expired`. |

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Seven views, the operations and transitions above; the package record and its rules first | Working flows in a real browser and by MCP reads, with error paths | 4–5 |
| Data and image collection | 23 productions, performance dates, packages, rules; up to 38 licensed photographs | Source, licence and date per item; completeness and broken-picture check | 2–2.5 |
| Synthetic data and assets | Seats, patrons, orders and credit over 24 months; 15 PDFs | Month-by-source table, consistency checks, request size | 1–1.5 |
| App integrations | Mail 1.3.0 notices | Receiver readback, retry, denied and unknown outcomes | 1 |
| Validation and reset | Tests, reset check, layout run, sequences | Reports and an evidence index at `evidence/README.md` | 2.5–3 |

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: (1) approval; (2) GUI and layout pairs; (3) dataset and picture manifest; (4) operations and transitions; (5) Mail demonstration; (6) validation and evidence. Mail 1.3.0 is pinned in every assembly.
- **Resources and total effort (required):** 10.5–13 person-days, one author, in sequence; about 3 calendar weeks part-time with review rounds. Costs are author time, storage well under 100 MB, and local or CI compute.
- **Scope boundary and open questions (required):** no real payments, ticket transfer or resale, casting, donations or second theatre. Settled in review: the theatre's pages give two exchange deadlines for season tickets, and the App keeps two hours for packages as its own stored value, so a correction changes nothing else. No question is open.
- **License and external dependencies (required):** own code and synthetic data under the repository licence (LICENSE); each picture under its own recorded licence, not redistributed on its own; nothing hosted elsewhere, and no external service at run time.
- **Resolved questions (required):** one reference product; the season package is the core record; refunds exist only when the theatre cancels.
