# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Reference app or website / URL (required):** Meal Train, a shared calendar for bringing meals to somebody (https://www.mealtrain.com/)
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** Social & communities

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

**✍️ Your answer (required):** SupperRota is a resettable, independently branded meal calendar, modelled on Meal Train only. When somebody has a baby, an operation or a loss, a friend opens a page for them, marks the evenings on which a meal would help, and shares the link. Each volunteer books one evening. The same person can be the organiser of one page, a volunteer on a second and the recipient of a third, and may do different things on each.

**Core workflows**

| Workflow | Start → action → result | Error or control example |
| :--- | :--- | :--- |
| Open a page | Recipient, dates, number of people, delivery time, preferences → page `active` with open dates | A page without a recipient's name is refused |
| Book an evening | A volunteer picks an open date and names a meal → date `booked` | A second volunteer on the same date is refused |
| Change my booking | Another meal, or another open date → booking updated, old date open again | The recipient is not told about a change, and the receipt says so |
| Cancel my booking | → date open again; the recipient is told | Somebody else's booking cannot be cancelled by a volunteer |
| Book for somebody else | The organiser books for a person on the list, or adds a name and an email address | For a person without email the organiser books under their own name and writes the cook's name in the notes |
| Take a date away | The organiser cancels the booking, or deletes the date together with it | Two different actions; after the first the date is still offered |
| Keep the address private | The street line is left empty → visitors read "Email the organizer for address." | The full address is never in a volunteer's read |
| Post an update | The organiser or the recipient writes to everybody on the page | A volunteer cannot post an update |

**Why it helps personal-agent tasks.** What goes wrong with a meal calendar lies outside it. A mother writes to a friend, not on the page, that the baby reacts to dairy, and three booked meals are full of cheese. A volunteer moves their evening, which tells nobody, while the recipient has planned to be away. A neighbour without email cooks under the organiser's name, so the reminder reaches the wrong person. An agent has to join the page, the messages, the calendar and what it knows about each cook. It also has to act within the role that its user has on that page.

**Related proposals, checked on 2026-12-30.** I searched the list of 240 Environment proposals for meal calendars and sign-up sheets. [#196](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/196) plans one household's own meals, [#302](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/302) is a workplace lunch programme, [#26](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/26) organises group events, and [#306](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/306) sells meal kits. None has many volunteers who each owe one meal to a third person.

**Rules and their sources.** Pages were read on 2026-12-30 through a tool that may return a stored copy. Each value is checked again on the live page at collection.

| Rule | Value in the App | Source |
| :--- | :--- | :--- |
| Volunteers | One for each day on a standard page | [Set-up questions](https://www.mealtrain.com/help/article/109-other-meal-train-page-set-up-questions) |
| Who edits a page | The signed-in organiser or recipient | [Edit a page](https://www.mealtrain.com/help/article/127-edit-a-meal-train-page-button) |
| Removing a booking | "Cancel Booking" keeps the date; "Delete" removes the date too | [Add dates](https://www.mealtrain.com/help/article/239-add-dates-to-a-meal-train-or-meal-train-plus-page) |
| A volunteer's own booking | Can be edited or cancelled by its owner only; the recipient is told only of a cancellation | [Edit or cancel a date](https://www.mealtrain.com/help/article/25-editcancelrechedule-a-date-i-signed-up-for-giver) |
| Changing a booking | Meal or date | [Participant questions](https://www.mealtrain.com/help/article/117-infrequent-participant-questions) |
| Booking for others | From the list, by name and email, or under the organiser's own name with a note | [Book for someone else](https://mealtrain.com/help/article/62-book-or-edit-a-date-for-someone-else) |
| Address | The street line is optional; the replacement text is quoted above | [Hide the address](https://www.mealtrain.com/help/article/61-hide-the-recipients-physical-address) |
| Details | Recipient, address, about, number of people and delivery time, special information | [Edit details](https://www.mealtrain.com/help/article/76-change-the-recipient-email-address-phone-about-this-meal-train-message-or-preferences) |
| Reminders | Email one week and one day before each meal | [How it works](https://mealtrain.com/learn) |
| Privacy | Private by default, reached through its link; not searchable by area | How it works; Participant questions |
| Account | Needed to book, not to view | Participant questions |
| Organisers | A second organiser can be added | [Tips](https://www.mealtrain.com/help/article/185-meal-train-page-tips-for-success) |
| A date in the past | Cannot be booked, moved to or cancelled | **App's own** |
| A change of preferences after a booking | Stored with its time; no message goes out | **App's own**, because the pages read describe none |

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`), required and pinned, for notices: a booking made, a booking cancelled, an update posted, and the two reminders. Messages 1.0.0, Calendar 1.3.0, Contacts 1.0.0 and Notes 1.0.0 are optional and separate: the Agent reads a text about an allergy or puts an evening on the user's calendar with their own tools. SupperRota does not call them.
- **Other apps and websites (required):** None at run time. A grocery App, for example [#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37), could later supply the ingredients for a booked meal; this link is deferred and not promised.

### Integration details

- **Operations and access (required):** MCP and a web GUI over the same operations and the same state.

| Agent operation | Effect | Refusals |
| :--- | :--- | :--- |
| `supperrota.pages.list`, `supperrota.pages.get`, `supperrota.dates.list`, `supperrota.bookings.list`, `supperrota.updates.list`, `supperrota.participants.list` | Read, as far as the user's role on that page allows | `not_found`, `role_not_allowed` |
| `supperrota.pages.create`, `supperrota.pages.update_details` | A page with its dates; recipient, address, people, delivery time, preferences | `missing_field`, `role_not_allowed` |
| `supperrota.dates.add`, `supperrota.dates.remove` | Offers a date, or removes it with any booking on it | `date_exists`, `date_in_past`, `role_not_allowed` |
| `supperrota.bookings.create` | Books one date, for the user or, by an organiser, for a participant | `date_taken`, `date_not_offered`, `date_in_past`, `role_not_allowed` |
| `supperrota.bookings.update` | Another meal, note or date | `date_taken`, `date_not_offered`, `not_your_booking` |
| `supperrota.bookings.cancel` | Date open again | `not_your_booking`, `already_cancelled`, `date_in_past` |
| `supperrota.updates.post` | A message on the page and by Mail to its participants | `role_not_allowed` |
| `supperrota.participants.add`, `supperrota.organizers.add` | A new person on the list; a second organiser | `already_added`, `role_not_allowed` |

Every write takes `request_id` and, for an existing record, `expected_version`. The receipt of a write names who will be told, so that "nobody" is visible. Setup, events and reset are for Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. They are not on the Agent's connection and the GUI has no control for them.
- **State and lifecycle (required):** App state is roles, texts and rules. Account state is one person, keyed by the shared `person_id`, with a role on each page. Run state is new pages, dates, bookings and updates.

| Record | Transition | Cause |
| :--- | :--- | :--- |
| Date | new → `open` | `pages.create`, `dates.add` |
| Date | `open` → `booked` | `bookings.create`, or a booking moved here |
| Date | `booked` → `open` | `bookings.cancel`, or a booking moved away |
| Date | `open` or `booked` → `removed` | `dates.remove`; a booking on it ends as `cancelled` |
| Date | `open` or `booked` → `past` | Clock: the day is over in the page's time zone |
| Booking | new → `active` → `cancelled` or `done` | The operations above; the clock |
| Page | `active` → `finished` | Clock: the last date is over. Adding a date makes it `active` again |

Time rules are measured against `ctx.virtual_now`. A read works out what is past; the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. Time alone therefore sends no reminder; reminders come from an event.

Worked example: a page offers every evening from Monday, 2026-11-09, to Sunday, 2026-11-15. Ruth books Saturday the 14th; its reminders are due on Saturday, 2026-11-07, and Friday, 2026-11-13. Because the booking is made on the 10th, only the second is still ahead. Ruth moves to Thursday the 12th: the 14th is open again, and the receipt says that nobody is told. Ruth cancels: the 12th is open again, and the recipient gets one email.

The same `request_id` with the same arguments returns the first receipt; with other arguments it fails `idempotency_conflict`. An old `expected_version` fails `stale_version`. If two people book the same date, the first commit wins and the second gets `date_taken`. A refusal changes nothing. Reset restores this App instance and its clock to the loaded seed; notices already delivered to Mail stay there.
- **Events and notifications (required):** Incoming, from Infra, for what other people do: `supperrota.booking.made`, `supperrota.booking.moved`, `supperrota.booking.dropped`, `supperrota.details.changed`, `supperrota.update.posted` and `supperrota.reminder.due`. Example, with invented people:

```json
{"event_id": "evt-booking-014", "at": "2026-11-10T18:05:00-06:00", "operation": "supperrota.booking.made", "payload": {"recipient_id": "recipient-odell", "date": "2026-11-14", "participant_id": "participant-ruth", "meal": "Chicken and rice bake"}}
```

The Agent may open a page or add dates during the run, so an event names the recipient and the date and never a page number. It applies to the one `active` page for that recipient. No such page or date gives `no_match` and two pages give `ambiguous_match`; in both cases nothing changes. An event that books a taken date returns `date_taken`. A repeated `event_id` with the same content returns the first receipt. Outgoing: `channel.email` to Mail's `mail.receive_notification`, payload `urn:pale:email-payload:1`. The business write commits first. A failed notice is retried with the same message ID; an unknown outcome is settled by reading the receiving mailbox. This message was checked against Mail 1.3.0's `router-message.schema.json` on 2026-12-30 and is valid:

```json
{
  "specversion": "1.0",
  "id": "evt-booking-014",
  "source": "urn:pale:app:supperrota",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-10T18:05:00-06:00",
  "subject": "booking-014",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-organizer-001"
    },
    "source_object": {
      "app_id": "supperrota",
      "account_id": "person-organizer-001",
      "object_type": "booking",
      "object_id": "booking-014"
    },
    "content": {
      "title": "SupperRota: Saturday, November 14 is booked",
      "body": {
        "format": "text/plain",
        "text": "Ruth will bring a chicken and rice bake for the Odell family on Saturday, November 14. See the calendar in SupperRota."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```
- **Shared data and dependencies (required):** Shared identifiers: `person_id` from the run's binding, `recipient_id`, `participant_id`, `page_id`, `date` and `booking_id`. One licensed photograph can stand on a page; there are no attachments in v1. The package runs on its own with only the shared runtime and Mail 1.3.0.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

Follow the [field-level guidance](../../docs/submission-evidence.md#public-facts-and-private-fields). Retain sourced public business facts where permitted, including small merchants, store locations and business contacts. Generate private account and transaction data. Use only relevant, permitted public display names as shown. Plan to redact personal and session details from screenshots and keep raw captures local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Six views: home, my pages, one page with its calendar and list, booking form, page set-up in four steps, updates. Reference pairs: [home](https://www.mealtrain.com/), [how it works](https://mealtrain.com/learn) and the public example pages shown in the help centre ([desktop](https://www.mealtrain.com/help/article/19-sample-meal-train-page-desktop), [phone](https://www.mealtrain.com/help/article/146-sample-meal-train-page-mobile)). Private pages of real people are never opened. If set-up needs an account, its pair is N/A, and the help centre's pictures serve for manual review only. | Every workflow in section 2 in a real browser, with start, action, result and one error path, tied to the MCP read of the same record, for all three roles. A layout run over the public pairs with an average of at least 0.5. No dead controls. | 4.5–5.5 |
| Data and image collection | Rules and field names from the help centre. About 120 dish names with ingredients from recipes that the U.S. government publishes for free reuse, and about 25 licensed photographs of food, each after its licence is read. | Source, licence and date for each item; every rule in the table of section 2 linked to the stored page it came from; broken-picture check. | 1–1.5 |
| Synthetic data and assets | Real pages are private, so none can be collected. Synthetic: 48 pages from 2025-01-01 to 2026-12-31, two starting in each month, with about 620 dates, 470 bookings, 150 updates and 160 invented people. The focus person organises three pages, volunteers on nine and receives one. Reasons are kept general, such as "a new baby" or "back from hospital". | A table by month and source. It will show plainly that rules and dish data are real and that every page is synthetic. Checks: one booking for each date, no booking after a page's end, and every dish against its page's preferences, with intended conflicts listed. The seed stays under 1.8 MiB; the smoke fixture is separate. | 2–2.5 |
| App integrations | Mail 1.3.0: five kinds of notice, one direction. Messages, Calendar, Contacts and Notes are read or written by the Agent through their own tools and are shown in one demonstration only. | The notice read back in the receiving mailbox with its ID; a retry that leaves one copy; a denied and an unknown outcome; the booking unchanged in all three; no notice after a moved booking. | 1 |
| Validation and reset | Business tests for each row of the workflow table and each refusal, for each role; two bookings for one date; public-runtime MCP tests; loading the full seed; reset after a run with writes; a count of distinct meal dates in `America/Chicago`. | Commands, versions and reports under `evidence/`, with an index that links each workflow to its screenshots, tests and Mail result. | 2 |

- **Milestones, owners and dependencies (required):** Owner Jerry391, in this order: (1) approval; (2) check of the live help pages; (3) roles and booking rules with their tests; (4) seed; (5) operations and events; (6) GUI and layout pairs; (7) Mail demonstration; (8) validation and evidence. Mail 1.3.0 is on `main`; no other dependency. The first version is due 14 days after approval, so approval of several of my Environment proposals at once would need an agreed order.
- **Resources and total effort (required):** 10.5–12.5 person-days, one author. No paid data and no generation cost. Storage well under 100 MB; local or CI compute.
- **Scope boundary and open questions (required):** v1 has the free standard page only. Left out: donations, gift cards, several activities on one day, other kinds of help, potlucks, sharing to social networks, and any contact with the real service. Open: whether a second organiser may remove the first, and what a volunteer sees of other volunteers' names. Both are settled from the live help pages at collection; if these say nothing, the App keeps the narrower choice and marks it as its own.
- **License and external dependencies (required):** Own code and synthetic data under the repository licence. Rules are restated in my own words with links; no logo, photograph or page text of the reference service is shipped, apart from the short button and address texts quoted above. Dish data and photographs under their own recorded licences. Nothing is hosted elsewhere and no external service is needed at run time.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
