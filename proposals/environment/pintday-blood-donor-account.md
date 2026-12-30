# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Reference app or website / URL (required):** American Red Cross Blood Donor, the donor account on the website and in the app (https://www.redcrossblood.org/)
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** None

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

Briefly describe the main workflows and why this environment would be useful for personal-agent tasks.

**✍️ Your answer (required):** PintDay is a resettable, independently branded blood donor account, seen from one donor and modelled on the American Red Cross only. A donor finds a drive or a centre, books a time for one kind of donation, moves or cancels it, and looks back at past donations. How soon they may come again depends on what they gave last time. On the day itself there is a questionnaire that only the donor may answer.

**Core workflows**

| Workflow | Start → action → result | Error or control example |
| :--- | :--- | :--- |
| Find a place | Postcode, dates and kind of donation → drives and centres with free times | Platelets are offered at centres only, never at a drive |
| Next possible date | → for each kind of donation, the first day allowed and why | After Power Red the wait is 112 days, not 56 |
| Book | A free time and a kind of donation → appointment `booked` | A day that is too early is refused, with the first day allowed |
| Move | Another time, place or kind → same appointment, new time; the old time is free again | If the new time has just gone, the old one stays |
| Cancel | → `cancelled`, time free again | A past appointment cannot be cancelled |
| Drive changed | The organiser cancels a drive or changes its hours → appointments end or are marked for a new choice | No other appointment is made for the donor |
| Day of donation | Questionnaire status `not open` → `open` → `done` | The Agent can see the status and can never answer |
| Look back | Donations with date, place, kind, basic readings, and when the blood went to a hospital | A donation that was stopped early shows as such and carries its own wait |

**Why it helps personal-agent tasks.** "Book me in to give blood again" has no single answer. The person gave Power Red last time and remembers only that it took longer. The office drive that colleagues talk about falls four days before the date allowed, and the next one is on the evening before a half marathon that is in the calendar. Last spring they felt faint because they had come straight from a night shift, as one message to a friend says. The agent has to join the donation history with the calendar and with what the person has said, choose a place they can get to, and leave the health questions to them.

**Related proposals, checked on 2026-12-30.** I searched the list of 240 Environment proposals for blood donation and donors and found none. [#541](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/541), my own, covers first-aid classes of the same organisation: other pages, other records and no shared workflow. [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470) books doctors and [#14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14) is a patient portal. In none of them does the last visit decide what the next one may be.

**Rules and their sources.** Pages were read on 2026-12-30 through a tool that may return a stored copy. Each value is checked again on the live page at collection.

| Rule | Value in the App | Source |
| :--- | :--- | :--- |
| Whole blood | Every 56 days, up to 6 times a year; about 1 hour | [Donation types](https://redcrossblood.org/donate-blood/how-to-donate/types-of-blood-donations.html); [requirements](https://redcrossblood.org/donate-blood/how-to-donate/eligibility-requirements) |
| Power Red | Every 112 days, up to 3 times a year; about 1.5 hours; own height and weight limits | Donation types; requirements |
| Platelets | Every 7 days, up to 24 times a year; about 2.5 to 3 hours; at centres only | Donation types; requirements |
| AB Elite plasma | Every 28 days, up to 13 times a year; about 1 hour 15 minutes; type AB only; at some centres | Donation types; requirements |
| Not well on the day | The donor should cancel | Requirements |
| Questionnaire (RapidPass) | On the day of the donation only; answered alone and without help; whether the donor can give is decided at the place | [RapidPass page](https://www.redcrossblood.org/RapidPass) |
| Account | Find places, book and move appointments, basic readings, history, notice when blood goes to a hospital | [App page](https://www.redcrossblood.org/blood-donor-app.html); [store entry](https://apps.apple.com/app/id911428916) |
| Reminders | Appointment reminders are sent | Store entry; the times are the **App's own**: two days before and on the morning |
| "A year" | Any 12 months | **App's own** unless the live pages say otherwise |
| Wait before another kind of donation | The wait of the last donation counts for every kind | **App's own** and cautious; replaced if the topic "Donation Intervals" on the live [list of criteria](https://www.redcrossblood.org/donate-blood/how-to-donate/eligibility-requirements/eligibility-criteria-alphabetical.html) gives another value |

The App says on every page that it is a simulation and gives no medical advice. It never says that somebody may donate, only that the waiting time is over.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`), required and pinned, for notices: appointment booked, moved or cancelled, reminder, drive changed, blood on its way to a hospital. Calendar 1.3.0, Messages 1.0.0 and Notes 1.0.0 are optional and separate: the Agent checks the day, reads what the person said and adds the appointment with their own tools. PintDay does not call them.
- **Other apps and websites (required):** None at run time. A training log or a transit App could later explain why a day or a place does not suit; these links are deferred and not promised.

### Integration details

- **Operations and access (required):** MCP and a web GUI over the same operations and the same state.

| Agent operation | Effect | Refusals |
| :--- | :--- | :--- |
| `pintday.places.search`, `pintday.places.get`, `pintday.slots.list` | Read: drives and centres, kinds of donation, free times | `not_found`, `unknown_postcode` |
| `pintday.next_dates.get` | Read: first day allowed for each kind, with the donation that causes it | — |
| `pintday.appointments.list`, `pintday.appointments.get`, `pintday.history.list`, `pintday.donor_card.get`, `pintday.questionnaire.status` | Read | `not_found` |
| `pintday.appointments.create` | One appointment | `too_early`, `yearly_limit`, `slot_taken`, `kind_not_offered`, `type_ab_only`, `already_booked` |
| `pintday.appointments.move` | Same appointment, other time, place or kind | The refusals of `create`, and `appointment_over` |
| `pintday.appointments.cancel` | `cancelled` | `appointment_over`, `already_cancelled` |

There is deliberately no operation that answers the questionnaire; the GUI shows its status and the sentence "Only the donor can answer this". Every write takes `request_id` and, for an existing record, `expected_version`. Setup, events and reset are for Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. They are not on the Agent's connection and the GUI has no control for them.
- **State and lifecycle (required):** App state is places, drives, times and rules. Account state is one donor with blood type, donor card, settings and past donations, keyed by the shared `person_id`. Run state is appointments, slot use and questionnaire status.

| Record | Transition | Cause |
| :--- | :--- | :--- |
| Appointment | new → `booked` | `appointments.create` |
| Appointment | `booked` → `booked` with a new time | `appointments.move` |
| Appointment | `booked` → `cancelled` | `appointments.cancel` |
| Appointment | `booked` → `ended_by_place` | Event `drive.changed` with `cancelled` |
| Appointment | `booked` → `choose_again` | Event `drive.changed` with hours that leave the time outside |
| Appointment | `choose_again` → `booked` or `cancelled` | `appointments.move`, `appointments.cancel` |
| Appointment | `booked` → `kept` | Event `donation.recorded` |
| Appointment | `booked` or `choose_again` → `missed` | Clock: the day is over |
| Questionnaire | `not_open` → `open` | Clock: the day of the appointment has begun |
| Questionnaire | `open` → `done` or `closed` | Event `questionnaire.done`; the clock |
| Donation | new → `recorded` → `sent_to_hospital` | Events |

Time rules are measured against `ctx.virtual_now`. A read works out what has changed by the clock; the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. Time alone therefore sends no reminder; reminders come from an event.

Worked example: whole blood on Saturday, 2026-09-12, allows the next donation from Saturday, 2026-11-07. A booking for a drive on Tuesday, 2026-11-03 fails with `too_early` and the date November 7. A booking for November 10 succeeds. Had the same donation been Power Red, the first day would be Saturday, 2027-01-02, and both would fail.

A write returns a receipt with record ID and version. The same `request_id` with the same arguments returns the first receipt; with other arguments it fails `idempotency_conflict`. An old `expected_version` fails `stale_version`. A move takes the new time and frees the old one in one commit. A refusal changes nothing. Reset restores this App instance and its clock to the loaded seed; notices already delivered to Mail stay there.
- **Events and notifications (required):** Incoming, from Infra: `pintday.drive.changed`, `pintday.slot.taken`, `pintday.donation.recorded`, `pintday.donation.sent`, `pintday.questionnaire.done` and `pintday.reminder.due`. Example, with an invented hall:

```json
{"event_id": "evt-drive-007", "at": "2026-11-05T09:30:00-05:00", "operation": "pintday.drive.changed", "payload": {"drive_id": "drive-grange-hall-1110", "change": "cancelled", "reason": "No heating in the hall"}}
```

The Agent books during the run, so an event names the place or the donor and never an appointment number. `drive.changed` reaches every appointment at that drive and is also valid when there is none. `donation.recorded` applies to the donor's one appointment on that day; none gives `no_match` and nothing changes. A repeated `event_id` with the same content returns the first receipt. Outgoing: `channel.email` to Mail's `mail.receive_notification`, payload `urn:pale:email-payload:1`. The business write commits first. A failed notice is retried with the same message ID; an unknown outcome is settled by reading the receiving mailbox. This message was checked against Mail 1.3.0's `router-message.schema.json` on 2026-12-30 and is valid:

```json
{
  "specversion": "1.0",
  "id": "evt-drive-007",
  "source": "urn:pale:app:pintday",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-05T09:30:00-05:00",
  "subject": "appointment-031",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-donor-001"
    },
    "source_object": {
      "app_id": "pintday",
      "account_id": "person-donor-001",
      "object_type": "appointment",
      "object_id": "appointment-031"
    },
    "content": {
      "title": "PintDay: your appointment on November 10 cannot take place",
      "body": {
        "format": "text/plain",
        "text": "The drive at Grange Hall is cancelled because the hall has no heating. Your appointment has ended. You can book another one in PintDay."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```
- **Shared data and dependencies (required):** Shared identifiers: `person_id` from the run's binding, `place_id`, `drive_id`, `slot_id`, `appointment_id` and `donation_id`. Places have an address and coordinates for sorting by distance; there are no map tiles and no attachments in v1. The package runs on its own with only the shared runtime and Mail 1.3.0.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

Follow the [field-level guidance](../../docs/submission-evidence.md#public-facts-and-private-fields). Retain sourced public business facts where permitted, including small merchants, store locations and business contacts. Generate private account and transaction data. Use only relevant, permitted public display names as shown. Plan to redact personal and session details from screenshots and keep raw captures local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Seven views: home, find a place, one place with its times, booking in three steps, my appointments, history with one donation's page, donor card. Reference pairs: [home](https://www.redcrossblood.org/), [donation types](https://redcrossblood.org/donate-blood/how-to-donate/types-of-blood-donations.html), [requirements](https://redcrossblood.org/donate-blood/how-to-donate/eligibility-requirements), [app page](https://www.redcrossblood.org/blood-donor-app.html) and the public drive finder. Pages behind the sign-in are N/A in the layout run; the pictures of the store entry serve for manual review only. No real appointment is made. | Every workflow in section 2 in a real browser, with start, action, result and one error path, tied to the MCP read of the same record. A layout run over the public pairs with an average of at least 0.5. No dead controls. | 4.5–5.5 |
| Data and image collection | Rules from the pages in section 2. Names, addresses, opening hours and kinds of donation of about 20 real donation centres in two states, and about 60 public halls, libraries and schools as places for drives, from public sources in their November 2026 state. About 15 licensed photographs. | Source, licence or terms, and date for each item; every rule linked to the stored page it came from; broken-picture check. If the terms do not allow the centre list to be reused, the centres are invented and the report says so. | 1.5–2 |
| Synthetic data and assets | Donor records are private, so none can be collected. Synthetic: about 900 drives from 2025-01-01 to 2026-12-31, about 26,000 times generated from compact daily patterns, and one focus donor with 11 donations of three kinds, one of them stopped early, and 5 cancelled or missed appointments. No illness, medicine or reason for a deferral is stored. | A table by month and source. It will show plainly that rules and place names are real and that every drive, time and donor is synthetic. A second implementation of the date rules checks every waiting time and yearly limit. The seed stays under 1.8 MiB; the smoke fixture is separate. | 2–2.5 |
| App integrations | Mail 1.3.0: six kinds of notice, one direction. Calendar, Messages and Notes are read or written by the Agent through their own tools and are shown in one demonstration only. | The notice read back in the receiving mailbox with its ID; a retry that leaves one copy; a denied and an unknown outcome; the appointment unchanged in all three. | 1 |
| Validation and reset | Business tests for each row of the workflow table and each refusal; date tests for all four kinds, across a year's end and a clock change; a move against a time that has just gone; a check that no operation can answer the questionnaire; public-runtime MCP tests; loading the full seed; reset after a run with writes; a count of distinct drive and donation dates in `America/New_York`. | Commands, versions and reports under `evidence/`, with an index that links each workflow to its screenshots, tests and Mail result. | 2 |

- **Milestones, owners and dependencies (required):** Owner Jerry391, in this order: (1) approval; (2) check of the live pages, above all the wait between different kinds of donation; (3) date rules with their tests; (4) seed; (5) operations and events; (6) GUI and layout pairs; (7) Mail demonstration; (8) validation and evidence. Mail 1.3.0 is on `main`; no other dependency. The first version is due 14 days after approval, so approval of several of my Environment proposals at once would need an agreed order.
- **Resources and total effort (required):** 11–13 person-days, one author. No paid data and no generation cost. Storage well under 100 MB; local or CI compute.
- **Scope boundary and open questions (required):** v1 has one donor in two states. Left out: donor teams, badges and gifts, parents' consent for young donors, health charts beyond the basic readings, a decision on who may donate, and any contact with the real service. Open: the wait between different kinds of donation, and what "a year" means for the yearly limit. Both are settled from the live pages at collection; if these stay silent, the App's own cautious values stand and are marked as such.
- **License and external dependencies (required):** Own code and synthetic data under the repository licence. Rules are restated in my own words with links; no logo, emblem, photograph or page text of the reference service is shipped. The red cross emblem is protected and appears nowhere in the App. Photographs and place data under their own recorded licences. Nothing is hosted elsewhere and no external service is needed at run time.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
