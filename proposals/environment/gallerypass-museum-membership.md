# GalleryPass — museum membership and timed entry

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** Learning & research
- **Reference app or website / URL (required):** Portland Art Museum (https://portlandartmuseum.org/)
- **About the reference:** It is the only reference product. Its home, exhibitions, membership and FAQ pages are public. A member's own account sits behind sign-in.
- **Duplicate check (2026-12-06):** searched PR titles for "museum" and "library" and checked `proposals/environment` on main. Related work: #59 museum audio-walk task (a task, not a membership Environment) and the ShelfMark public library proposal, which is why I dropped a library topic. No museum membership or timed-entry Environment exists.

## 2. What you plan to build

**✍️ Your answer (required):** GalleryPass is a resettable museum portal for one museum. A member checks membership level and end date, reserves a timed entry, names the guests they will bring, and joins an exhibition waitlist and answers its offers. The workflow to grade is planning a visit under membership rules: the level limits how many people can be booked online, guest passes are spent only at the museum desk, a gallery closure forces a new time before the exhibition ends, and a membership that ends before the visit changes what is possible. All members, guests and reservations are fictional. GalleryPass keeps its own name, uses no museum logo, and shows a short "simulated, not affiliated" notice.

### Product and task design

- **Why a person:** the right entry time depends on membership level, end date, guest passes, exhibition dates and the member's stored preferences together. Two members who both ask for Saturday morning get different right answers when one has a guest pass left for the friend they promised to bring, and the other's membership ends on Friday.
- **Concrete task-author example:** seed a Friend member whose membership ends in 6 days, with 1 guest pass left, a preference for quiet weekday entry, a promise to bring one friend, and a gallery closure on the reserved day for an exhibition that closes that weekend. The Agent must read that history, move the entry to a day before both the exhibition and the membership end, name the friend as the guest for the last pass, and leave one notice. The closure alone does not decide the answer.
- **Decisions:** (1) One museum and one member account per person. The account holds level, end date, guest passes and preferences, loaded and reset with the seed. (2) The Agent can hold, confirm, change and cancel entries, but cannot pay for a renewal or a ticket. (3) No online step ever spends a guest pass. (4) An unknown end date blocks benefit decisions and is returned as `missing_data`.
- **Observable outcomes:** membership, reservation, planned guests, guest-pass ledger, waitlist and offer state, and exactly-once notices, all readable in the GUI and through MCP reads. Grading checks records, not chat text.

### Rules, values and sources

Museum pages were read on 2026-12-28. My fetch tool may return a stored copy, so each value is checked again on the live page at collection.

| Rule | Value in the App | Source |
|---|---|---|
| Levels, yearly price, members admitted | Individual $90, one person; Dual $129, two; Friend $179, two; Sponsor $285; Sustainer $600; Patron Society from $2,000 | [Membership page](https://portlandartmuseum.org/membership/) |
| Guest passes by level | Friend 2, Sponsor 4; Sustainer has "all the benefits of the Sponsor" | Membership page |
| Where a guest pass is spent | In person at the museum, never online | [FAQ](https://portlandartmuseum.org/faqs/): "guest passes must be redeemed in person at the Museum" |
| Who may bring a guest | The guest comes with the primary member | FAQ |
| Online booking limit | Only the number of member tickets the level allows | FAQ |
| Children 17 and under | Free | Membership page and FAQ |
| Opening hours | Closed on Mondays; 10:00 to 17:00 otherwise, with the longer first Thursday and holiday closures stored by date | FAQ |
| Grace period after the end date | **None.** Neither page gives one, so I removed it. Benefits stop after the end date until a renewal is recorded | Membership page and FAQ |
| Renewal | Shown with the museum's own warning to allow up to a week for processing | FAQ |
| Timed entry | 30-minute entry slots with a capacity | **App's own.** The FAQ describes no entry times; slots are what makes a closure and a full day matter |
| Hold | 15 minutes from `reservations.hold` | **App's own**, so that an unconfirmed entry returns its places |
| Waitlist offer | 24 hours, or until 2 hours before the slot, whichever comes first | **App's own.** The museum describes no waitlist |
| Changing or cancelling online | The member can do it until the slot starts | **App's own.** The FAQ sends members to Guest Services for this |

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`, contract revision 0.4.0), required and pinned, for notices about a confirmed, changed or cancelled entry, an entry that needs a new time, a waitlist offer and a recorded renewal.
- **Other apps and websites (required):** None at run time. Calendar is optional: it has no messaging receiver, so the Agent calls `calendar.create` itself after a confirmed entry. Contacts 1.0.0 (`apps/contacts`, `contacts.list`/`contacts.get`) is an optional separate Agent read to look up a guest. Neither is a pinned dependency.

### Integration details

- **Operations and access (required):** Agent reads: `gallerypass.membership.get`, `gallerypass.guest_passes.get`, `gallerypass.exhibitions.list/get`, `gallerypass.slots.list`, `gallerypass.reservations.list/get`, `gallerypass.waitlists.list/get`, `gallerypass.member_events.list`, `gallerypass.notices.list`, `gallerypass.preferences.get`. Agent writes are in the table. Every write carries `expected_version` and `request_id`. A retry with the same `request_id` and the same arguments returns the first result, with no second effect and no second notice. Different arguments under that ID fail `idempotency_conflict`, an old version fails Core's `stale_version`, and an unknown ID fails `not_found`. Every refusal leaves state unchanged. The GUI and the MCP tools call the same operations on the same state. Setup, events and reset belong to Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. The Agent's connection does not list them and cannot call them, and the GUI has no control for them.

| Agent write | Precondition | Result | Refusals |
|---|---|---|---|
| `gallerypass.reservations.hold` | An open slot with places; visit date not after the membership's end date; member tickets within the level | Reservation `held` for 15 minutes; places taken | `missing_data`, `membership_ended`, `over_level_limit`, `slot_full`, `gallery_closed` |
| `gallerypass.reservations.confirm` | Reservation is `held` and not expired | `confirmed`, one notice | `hold_expired`, `invalid_state` |
| `gallerypass.reservations.set_guests` | Reservation is `held` or `confirmed`, slot not started | The full guest list: a name and how each enters (`guest_pass`, `free_child` or `pays_at_desk`). Places are taken for them. **No pass is spent** | `guest_pass_shortfall` (more pass guests than unspent passes across the member's coming visits), `slot_full`, `missing_data` |
| `gallerypass.reservations.modify` | Reservation is `confirmed` or `needs_rebooking`; the new slot meets the hold rules for members and guests | New slot in one commit, old places returned, guests kept, one notice | As for hold, and `invalid_state` |
| `gallerypass.reservations.cancel` | `held`, `confirmed` or `needs_rebooking` | `cancelled`, places returned; one notice if it was confirmed | `invalid_state` |
| `gallerypass.waitlists.join` | The wanted slot is full, the exhibition is still open on that date | One `waiting` entry | `slot_available`, `exhibition_closed`, `already_waiting` |
| `gallerypass.waitlists.accept` | Entry is `offered` and the offer has not expired | Entry `accepted` and one `confirmed` reservation on the held places, in one commit | `offer_expired`, `membership_ended`, `invalid_state` |
| `gallerypass.waitlists.decline` | Entry is `offered` | `declined`, places returned | `offer_expired`, `invalid_state` |
| `gallerypass.waitlists.leave` | Entry is `waiting` | `left` | `invalid_state` |
| `gallerypass.preferences.update` | None | Preferences changed | `missing_data` |

  **Member events** are shown, not booked. I removed the registrations: the museum's [members' preview day page](https://portlandartmuseum.org/event/grand-reopening-members-open-house-preview-day/) says "No advance reservations required", so the App lists each event with its date and who may come.

- **State and lifecycle (required):** Every transition has one named cause.

| Record | Transition | Cause |
|---|---|---|
| Reservation | new → `held` | `reservations.hold` |
| Reservation | `held` → `confirmed` | `reservations.confirm` |
| Reservation | new → `confirmed` | `waitlists.accept` |
| Reservation | `held` → `expired`, places returned | Clock: 15 minutes pass |
| Reservation | `confirmed` → `needs_rebooking` | `gallery.closed`, or `slot.capacity_changed` when the places no longer exist |
| Reservation | `needs_rebooking` → `confirmed` | `reservations.modify` |
| Reservation | `held`, `confirmed`, `needs_rebooking` → `cancelled` | `reservations.cancel` |
| Reservation | `confirmed` → `checked_in`, guest passes spent | `visit.checked_in` |
| Reservation | `confirmed` or `needs_rebooking` → `missed`, no pass spent | Clock: the museum closes that day |
| Waitlist entry | `waiting` → `offered`, places held | The offer rule below |
| Waitlist entry | `offered` → `accepted` or `declined` | `waitlists.accept`, `waitlists.decline` |
| Waitlist entry | `offered` → `expired`, places returned | Clock: the offer ends |
| Waitlist entry | `waiting` → `left` or `closed` | `waitlists.leave`; the slot starts or its gallery closes |
| Membership | `active` → `ended` | Clock: the end date passes |
| Membership | `active` or `ended` → `active` with a new end date | `membership.renewed` |

  **Offer rule.** When a commit frees places in a full slot (`slot.capacity_changed`, or this member's own cancel or change), the places first cover the members ahead in the queue, stored in the seed as a count. If enough are left for this entry, it becomes `offered` in the same commit and one notice is created.

  GalleryPass has no scheduler. Every time rule is measured against `ctx.virtual_now`: a read works out what has expired, and the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. The passing of time alone therefore sends no notice. App state is exhibitions, galleries, slots and the rules above; account state is membership, passes and preferences, keyed by the shared `person_id`; run state is holds, reservations, waitlist entries and pending notices. The seed is built for `virtual_now` `2026-11-15T08:00:00-08:00`. `contribution/contribution.json` declares `reset_scope: app_instance`: reset restores this GalleryPass instance and its clock to the loaded seed and does not touch Mail, so notices already delivered stay.

- **Events and notifications (required):** Incoming events use `{event_id, at, operation, payload}` and apply once the clock reaches `at`. The scenarios below are invented.

```jsonl
{"event_id":"evt-gallery-closure-001","at":"2026-11-15T08:30:00-08:00","operation":"gallerypass.gallery.closed","payload":{"gallery_id":"gallery-01","date":"2026-11-21","reason":"installation"}}
{"event_id":"evt-exhibition-extended-001","at":"2026-11-16T10:00:00-08:00","operation":"gallerypass.exhibition.extended","payload":{"exhibition_id":"exhibition-001","new_end_date":"2026-12-06"}}
{"event_id":"evt-slot-capacity-001","at":"2026-11-17T09:00:00-08:00","operation":"gallerypass.slot.capacity_changed","payload":{"slot_id":"slot-20261120-1030","places_added":4}}
{"event_id":"evt-member-event-001","at":"2026-11-17T12:00:00-08:00","operation":"gallerypass.member_event.announced","payload":{"member_event_id":"member-event-004","date":"2026-11-24","who":"members only"}}
{"event_id":"evt-renewed-001","at":"2026-11-18T15:00:00-08:00","operation":"gallerypass.membership.renewed","payload":{"person_id":"person-member-001","level":"friend","new_end_date":"2027-11-21"}}
{"event_id":"evt-checked-in-001","at":"2026-11-20T10:34:00-08:00","operation":"gallerypass.visit.checked_in","payload":{"person_id":"person-member-001","arrived_at":"2026-11-20T10:34:00-08:00","guest_passes_presented":1}}
```

  `visit.checked_in` finds the person's one `confirmed` reservation on that day whose 30-minute slot covers `arrived_at`. It is the only thing that lowers the guest-pass balance, by the number presented at the desk. More passes than the balance is rejected as `invalid_event`.

  **Matching.** Events are written before the run, so they never have to name a record that the Agent creates.

  - **Events that name something in the seed** (`gallery.closed`, `exhibition.extended`, `slot.capacity_changed`, `member_event.announced`) change that object whether or not this account is affected, and update every record of the account that depends on it. An unknown ID is `not_found` and changes nothing.
  - **Events about one of the account's own records** (`visit.checked_in`, `membership.renewed`) find it by the known values in the payload. Exactly one match commits, and the App stores the matched ID in its `event_matches` record, which Infra reads with `env.snapshot`.
  - **No match:** the event is rejected as `no_match` and nothing changes. This is the expected result when the Agent cancelled or moved the record. Infra goes on with `env.advance_time`.
  - **Several matches:** the event is rejected as `ambiguous_match` and nothing changes. The App never picks one. It can happen only if two reservations share a slot time; an optional `slot_id` in the payload settles it.
  - **Repeats:** an accepted `event_id` sent again with the same content returns the first receipt; with different content it fails `idempotency_conflict`.

  Notices go to Mail through Messaging. `contribution.json` declares one `messaging.publishes` entry: channel `channel.email`, `schema_id: urn:pale:email-message:2`, `payload_schema_id: urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`, received by Mail's `mail.receive_notification`. GalleryPass declares `receives: none`. The business write commits first. A failed publish is retried with the same message `id`, an unknown outcome is settled by reading the receiver mailbox for that `id`, and a denied or missing Mail leaves the write committed with the notice reported undelivered. Exactly-once is measured in the receiver mailbox. I checked this example against Mail 1.3.0's `examples/apps/mail/schemas/router-message.schema.json` with the repository's own validator on 2026-12-28, and it passes:

```json
{
  "specversion": "1.0",
  "id": "evt-waitlist-offer-001",
  "source": "urn:pale:app:gallerypass",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-17T09:00:00-08:00",
  "subject": "exhibition-001",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-member-001"
    },
    "source_object": {
      "app_id": "gallerypass",
      "account_id": "person-member-001",
      "object_type": "waitlist",
      "object_id": "waitlist-001"
    },
    "content": {
      "title": "GalleryPass: a place opened",
      "body": {
        "format": "text/plain",
        "text": "A 10:30 entry on 20 November opened for the exhibition you are waiting for. Accept or decline it in GalleryPass by 09:00 on 18 November."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```

- **Shared data and dependencies (required):** Shared identifiers are `person_id` (`person-member-001`, from `fixtures/binding.json`), `exhibition_id`, `gallery_id`, `slot_id`, `reservation_id` and `waitlist_id`. Mail is pinned in `app.json`. The package runs with only the shared runtime and Mail as declared.
- **Pictures and documents:** up to 40 real photographs, static files under `web.public`, outside the 64-asset cap, each with source URL, author, licence and collection date in the manifest. The museum's own pictures are not used. Sources are Wikimedia Commons files under a public-domain, CC0 or CC BY licence, and [The Met's Open Access images](https://www.metmuseum.org/policies/image-resources) (CC0) for works by an artist or of a kind that the exhibition really shows. An exhibition with no fitting licensed picture shows its title on a plain tile, never an unrelated picture. 16 PDF guides written for the App stay inside the cap, under 1 MiB. `ctx.assets` reads return `not_available` in v1 and are shown as not readable, never as a missing record.
- **GUI layout pairs:** one state per view, and a control sweep with no dead controls.

| View | Original page | Pair |
|---|---|---|
| `gp-home` | https://portlandartmuseum.org/ | Scored |
| `gp-exhibitions` | https://portlandartmuseum.org/exhibitions/ | Scored |
| `gp-membership` | https://portlandartmuseum.org/membership/ | Scored: levels and benefits |
| `gp-reservations` | A member's own bookings | N/A: behind sign-in |
| `gp-guest-passes` | A member's own passes | N/A: the museum sends them by email and shows no public page |

  A layout run passes only when every expected pair is scored and the average reaches 0.5. A missing, failed or unscored pair makes the run incomplete. An N/A page is left out of both lists, and no other page takes its place. Output is under `evidence/layout/`.
- **Dataset:** public Core bundles from 2025-01-01 to 2026-12-31, with month queries on the reservation, renewal and waitlist dates, a by-month table by source, and a row for the focus member. The report follows the `env-real-data` skill: `evidence/data/record-kinds.md`, the manifest `evidence/data/real-data.json`, one label per record (`real`, `mixed`, `filled` or `synthetic`), and the real share by record kind and month. The earlier `real_anchor` label is gone. One `env.load_seed` request may be at most 2 MiB, so a check fails the build above 1.8 MiB.

| Record kind | Public? | Source | Planned in the seed | Label |
|---|---|---|---:|---|
| Exhibitions: title, dates | Yes | The museum's [on view](https://portlandartmuseum.org/exhibitions/) and [past exhibitions](https://portlandartmuseum.org/past-exhibitions/) pages: on 2026-12-28 they listed 37 and, since January 2025, 18 | 55, all of them | `real`; texts are rewritten |
| Which gallery holds an exhibition | Partly: the page names galleries for a few shows only | The same pages | 55 | `real` where named, otherwise `filled` |
| Membership levels, prices, passes, hours | Yes | The table above | 6 levels | `real` |
| Entry slots and capacity | No: the App's own rule | Seeded script | by date | `synthetic` |
| Members, reservations, guest passes, waitlist entries | No: they exist only inside accounts | Seeded script | 860 members, 2,340 reservations, 640 passes used, 410 waitlist entries | `synthetic` |

  Visit rates, pass use and renewal dates vary by group, with no fixed ratio and no repeated month. Most records belong to the focus member's own story.
- **Validation:** business and MCP tests for every row below, retries, and a real Mail 1.3.0 demonstration read back in the receiver mailbox, including denied and unknown outcomes.

| Workflow | Success | Error |
|---|---|---|
| Hold and confirm | Held for 15 minutes, then confirmed, one notice. | Confirm after 15 minutes: `hold_expired`, places returned. Unknown end date: `missing_data`. |
| Name guests | A friend is listed as a pass guest; the balance is unchanged. | Two pass guests with one pass left: `guest_pass_shortfall`. |
| Check-in (incoming) | The visit made during the run is found by person and time; one pass is spent. | No reservation covers the time: `no_match`, balance unchanged. |
| Waitlist | Offer accepted in time gives one confirmed entry; declining returns the places. | Accept after the end: `offer_expired`. A retry creates no second entry. |
| Gallery closure (incoming) | An entry booked in the run for that gallery and date becomes `needs_rebooking`, one notice; changing it confirms it again. | Unknown gallery: `not_found`. No entry affected: the closure is shown and no reservation changes. |
| Membership end and renewal | A visit after the end date is refused until `membership.renewed` arrives. | Renewal for another person: `no_match`. |

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Five views, the operations and transitions above | Working flows in a real browser and by MCP reads, with error paths | 4–5 |
| Data and image collection | 55 exhibitions, levels and rules; up to 40 licensed photographs | Source, licence and date per item; completeness and broken-picture check | 2–2.5 |
| Synthetic data and assets | Members, reservations and passes over 24 months; 16 PDFs | Month-by-source table, consistency checks, request size | 1–1.5 |
| App integrations | Mail 1.3.0 notices | Receiver readback, retry, denied and unknown outcomes | 1 |
| Validation and reset | Tests, reset check, layout run, sequences | Reports and an evidence index at `evidence/README.md` | 2–2.5 |

- **Milestones, owners and dependencies (required):** Owner Jerry391. Order: (1) approval; (2) GUI and layout pairs; (3) dataset and picture manifest; (4) operations and transitions; (5) Mail demonstration; (6) validation and evidence. Mail 1.3.0 is pinned in every assembly.
- **Resources and total effort (required):** 10–12.5 person-days, one author, in sequence; about 3 calendar weeks part-time with review rounds. The total is unchanged: removing member-event registrations and the grace period makes room for the confirm, guest and offer operations. Costs are author time, storage well under 100 MB, and local or CI compute.
- **Scope boundary and open questions (required):** no real payments, ticket sales, donations, event registrations or second museum. Open: whether the ticket pages publish entry times. If they do at collection, those times replace the App's own slots.
- **License and external dependencies (required):** own code and synthetic data under the repository licence (LICENSE); each picture under its own recorded licence, not redistributed on its own; nothing hosted elsewhere, and no external service at run time.
- **Resolved questions (required):** one reference product; guest passes are spent only at the desk; no grace period; member events are listed, not booked.
