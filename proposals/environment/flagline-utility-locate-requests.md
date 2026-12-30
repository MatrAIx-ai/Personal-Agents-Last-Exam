# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Reference app or website / URL (required):** NC811, North Carolina's utility locate request service (https://nc811.org/)
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Public service & law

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

**✍️ Your answer (required):** FlagLine is a resettable, independently branded "call before you dig" service, seen from one household's account and modelled on NC811 only. Before digging a post hole or planting a tree, a person asks for the buried lines to be marked. Each utility on the ticket then answers for itself, and the ticket runs out after 28 days. A ticket can be valid while one utility has not answered, and complete while the person's own buried lines are unmarked.

**Core workflows**

| Workflow | Start → action → result | Error or control example |
| :--- | :--- | :--- |
| New ticket | An address, a work area, a type of work and a start → ticket `open`; utilities notified; legal start and last day worked out | A start before the third full working day is accepted only as short notice and is marked so |
| Follow the answers | Utilities post response codes → the ticket shows each one's latest answer and what is still missing | "Not complete" from one utility keeps the ticket unready although five others are done |
| Three-hour notice | A utility has not marked or an unmarked line is seen → notice to that utility | A second notice to the same utility is refused |
| Extend | Work goes on after day 28 → update ticket with a new number, linked to the old one | An update after the last day is refused; a new ticket is needed |
| Marks are gone | Rain or mowing removed them, ticket still running → new marks requested, with the same last day | Refused on an expired ticket |
| Cancel | Within three full working days → ticket `cancelled`, utilities told | Later cancellation is refused and the ticket stays open |
| Change of plan | Another part of the garden → the old area cannot be stretched; a new ticket is needed | An update with a different area is refused |
| Private lines | The person lists lines behind the meter → shown on each ticket as "not marked by this service" | The list never changes what the utilities do |

**Why it helps personal-agent tasks.** The digging day depends on facts that the form never asks for. A fence builder comes on Saturday, but the request was made on the Thursday before a holiday weekend. A garden light runs on a cable that the last owner buried, and only an old email says so. One helper brings a hand shovel and another a powered auger, which changes how close to a mark they may work. The agent has to join the ticket, the answers, the calendar and the household's own history, then move the right thing: the helper, the area or the day.

**Related proposals, checked on 2026-12-29.** I searched the list of 235 Environment proposals for digging, excavation and underground lines and found none. [#268](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268) tracks street complaints, [#170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170) covers utility accounts and [#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) books a handyman. None has a request that several independent parties must each answer before a person may act.

**Rules and their sources.** Pages were read on 2026-12-29 through a tool that may return a stored copy. Each value is checked again on the live page at collection. The [entry guide](https://nc811.org/wp-content/uploads/2026/07/July-9-2026-Updated-Remote-Ticket-Entry-User-Guide.pdf) is the edition of July 9, 2026.

| Rule | Value in the App | Source |
| :--- | :--- | :--- |
| Notice | Three full working days; the day of the request, weekends and listed state holidays do not count | Entry guide |
| Holidays | The twelve named in the guide, with their observed days | Entry guide |
| Life of a ticket | 28 calendar days including the legal start date | Entry guide; [process page](https://nc811.org/safe-digging-process/) |
| Extending | At least three full working days before the last day; a new number; area and details cannot change | Entry guide |
| Cancelling | Within three full working days of the request, with a reason | Entry guide |
| Three-hour notice | One for each utility on a ticket; not on a short-notice ticket | Entry guide; [FAQ](https://nc811.org/frequently-asked-questions/) |
| Marks gone | Only on a running ticket; ends the same day as the original; cannot be extended | Entry guide |
| Answers | Codes such as 10 no conflict, 20 marked, 30 not complete, 40 no access, 50 critical line not marked, 60 agreed schedule, 999 no answer in time | [Response codes](https://nc811.org/?p=415) |
| Distance from a mark | 24 inches on each side; inside it, dig by hand with care | FAQ |
| Private lines | Not marked by the service | FAQ; process page |
| Size | At most 1,320 feet for one ticket; a household ticket covers one address | FAQ; process page |
| Whether a ticket is ready | Legal start reached and every latest answer is 10 or 20. Codes 50, 55, 60 and 110 show as "talk to the utility first"; every other code is "not ready" | **App's own**, a display rule, never advice that digging is safe |

The App says on every page that it is a simulation and that a real project needs a real request to 811.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`), required and pinned, for notices: ticket opened, a new answer, all answers in, ticket near its last day. Calendar 1.3.0, Messages 1.0.0, Contacts 1.0.0 and Files 1.0.0 are optional and separate: the Agent reads the helper's visit, the old owner's email or a site plan with their own tools and moves the calendar entry itself. FlagLine does not call them.
- **Other apps and websites (required):** None at run time. A handyman or garden-centre App could later supply a visit or a delivery date, for example [#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) or my own [#459](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/459); these links are deferred and not promised.

### Integration details

- **Operations and access (required):** MCP and a web GUI over the same operations and the same state.

| Agent operation | Effect | Refusals |
| :--- | :--- | :--- |
| `flagline.addresses.list`, `flagline.tickets.list`, `flagline.tickets.get`, `flagline.responses.list`, `flagline.dates.preview`, `flagline.private_lines.list`, `flagline.codes.list` | Read. `dates.preview` gives legal start, last day and last day to extend for a request made now | `not_found` |
| `flagline.tickets.create` | One ticket and its list of notified utilities | `missing_field`, `area_too_long`, `past_start` |
| `flagline.tickets.update` | A linked ticket with a new number and a new 28 days | `ticket_expired`, `area_changed`, `not_updatable`, `already_updated` |
| `flagline.tickets.remark` | A request for new marks with the old last day | `ticket_expired`, `not_started` |
| `flagline.tickets.three_hour` | A notice to one utility | `already_sent`, `short_notice_ticket`, `not_started` |
| `flagline.tickets.cancel` | `cancelled`, with a reason | `cancel_window_closed`, `already_cancelled` |
| `flagline.private_lines.set` | The household's own list of private lines | `missing_field` |

Every write takes `request_id` and, for an existing record, `expected_version`. Setup, events and reset are for Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. They are not on the Agent's connection and the GUI has no control for them. There is no utility-side console: utilities act only through events.
- **State and lifecycle (required):** App state is utilities, their service areas, holidays, response codes and rules. Account state is one household with its addresses, private lines and past tickets, keyed by the shared `person_id`. Run state is new tickets, answers and notices.

| Record | Transition | Cause |
| :--- | :--- | :--- |
| Ticket | new → `open` | `tickets.create`, `tickets.update`, `tickets.remark` |
| Ticket | `open` → `cancelled` | `tickets.cancel` |
| Ticket | `open` → `extended` | A linked update is created |
| Ticket | `open` → `replaced` | A request for new marks is created; it takes the later answers |
| Ticket | `open`, `extended` or `replaced` → `expired` | Clock: the last day has passed |
| Answer, one for each utility | `waiting` → a code; a code → a later code | Event `response.posted` |
| Answer | `waiting` → 999 | Clock: the legal start is reached without an answer |
| Three-hour notice | new → `sent` → `answered` | `tickets.three_hour`; the next answer from that utility |

Time rules are measured against `ctx.virtual_now`. A read works out what has expired; the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. Time alone therefore sends no notice; the "near its last day" notice comes from an event.

Worked example: a request made on Thursday, 2026-11-19. Friday, Monday and Tuesday are the three full working days, so the legal start is Wednesday, 2026-11-25, and the last day is Tuesday, 2026-12-22. A request made one day later, on Friday the 20th, counts Monday, Tuesday and Wednesday, skips the two Thanksgiving holidays and the weekend, and starts on Monday, 2026-11-30.

A write returns a receipt with record ID and version. The same `request_id` with the same arguments returns the first receipt; with other arguments it fails `idempotency_conflict`. An old `expected_version` fails `stale_version`. A refusal changes nothing. Reset restores this App instance and its clock to the loaded seed; notices already delivered to Mail stay there.
- **Events and notifications (required):** Incoming, from Infra: `flagline.response.posted`, `flagline.marks.destroyed`, `flagline.ticket.reminder_due` and `flagline.utility.added`. Example, with an invented utility:

```json
{"event_id":"evt-response-001","at":"2026-11-24T14:20:00-05:00","operation":"flagline.response.posted","payload":{"address_id":"address-home","utility_id":"utility-water-01","code":30,"note":"Meter box under a parked car"}}
```

The Agent creates tickets during the run, so an event names the address and the utility and never a ticket number. It applies to the one `open` ticket for that address that lists the utility. No such ticket gives `no_match`, and two give `ambiguous_match` unless `area_label` settles it; in both cases nothing changes. A repeated `event_id` with the same content returns the first receipt. Outgoing: `channel.email` to Mail's `mail.receive_notification`, payload `urn:pale:email-payload:1`. The business write commits first. A failed notice is retried with the same message ID; an unknown outcome is settled by reading the receiving mailbox. This message was checked against Mail 1.3.0's `router-message.schema.json` on 2026-12-29 and is valid:

```json
{
  "specversion": "1.0",
  "id": "evt-response-001",
  "source": "urn:pale:app:flagline",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-24T14:20:00-05:00",
  "subject": "ticket-001",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-household-001"
    },
    "source_object": {
      "app_id": "flagline",
      "account_id": "person-household-001",
      "object_type": "ticket",
      "object_id": "ticket-001"
    },
    "content": {
      "title": "FlagLine: one utility is not finished",
      "body": {
        "format": "text/plain",
        "text": "Water posted code 30, not complete: meter box under a parked car. Five of six utilities have answered. See the ticket in FlagLine."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```
- **Shared data and dependencies (required):** Shared identifiers: `person_id` from the run's binding, `address_id`, `utility_id`, `ticket_id` and `notice_id`. A work area is text plus a length in feet and a simple outline on a plan drawn by the App; there are no map tiles and no attachments in v1. The package runs on its own with only the shared runtime and Mail 1.3.0.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

Follow the [field-level guidance](../../docs/submission-evidence.md#public-facts-and-private-fields). Retain sourced public business facts where permitted, including small merchants, store locations and business contacts. Generate private account and transaction data. Use only relevant, permitted public display names as shown. Plan to redact personal and session details from screenshots and keep raw captures local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Six views: home, new ticket in four steps, my tickets, one ticket with its answers and dates, response codes, private lines. Reference pairs: [home](https://nc811.org/), [process page](https://nc811.org/safe-digging-process/), [FAQ](https://nc811.org/frequently-asked-questions/) and [response codes](https://nc811.org/?p=415). The web form for a single address is opened by the author at collection, without sending a request. If it needs an account, its pair is N/A and the figures in the public entry guide serve for manual review only. | Every workflow in section 2 in a real browser, with start, action, result and one error path, tied to the MCP read of the same record. A layout run over the public pairs with an average of at least 0.5. No dead controls. | 4.5–5.5 |
| Data and image collection | Rules, 19 response codes, twelve holidays with observed days for 2025 to 2027, colour code of marks, and place and street names for one county from a public state or county source, chosen after its licence is read. About 15 licensed photographs of marks, flags and garden work. | Source, licence and date for each item; every rule in the table of section 2 linked to the stored page it came from; broken-picture check. | 1.5–2 |
| Synthetic data and assets | Tickets are private, so none can be collected. Synthetic: 14 invented utilities, 420 household tickets from 2025-01-01 to 2026-12-31 with about 2,300 answers for the neighbourhood statistics, and a focus household with nine tickets, two addresses and four private lines. Answer times vary by utility, season and holidays. | A table by month and source. It will show plainly that rules, codes, holidays and place names are real and that every ticket is synthetic. A second implementation of the date rules checks every legal start, last day and last day to extend. The seed stays under 1.8 MiB; the smoke fixture is separate. | 2–2.5 |
| App integrations | Mail 1.3.0: four notices, one direction. Calendar, Messages, Contacts and Files are read by the Agent through their own tools and are shown in one demonstration only. | The notice read back in the receiving mailbox with its ID; a retry that leaves one copy; a denied and an unknown outcome; the ticket unchanged in all three. | 1 |
| Validation and reset | Business tests for each row of the workflow table and each refusal; date tests around Thanksgiving, Christmas and New Year; public-runtime MCP tests; loading the full seed; reset after a run with writes; a count of distinct ticket and answer dates in `America/New_York`. | Commands, versions and reports under `evidence/`, with an index that links each workflow to its screenshots, tests and Mail result. | 2 |

- **Milestones, owners and dependencies (required):** Owner Jerry391, in this order: (1) approval; (2) check of the live pages and of the single-address form; (3) date rules with their tests; (4) seed; (5) operations and transitions; (6) GUI and layout pairs; (7) Mail demonstration; (8) validation and evidence. Mail 1.3.0 is on `main`; no other dependency. The first version is due 14 days after approval, so approval of several of my Environment proposals at once would need an agreed order.
- **Resources and total effort (required):** 11–13 person-days, one author. No paid data and no generation cost. Storage well under 100 MB; local or CI compute.
- **Scope boundary and open questions (required):** v1 has one state's rules, one household and dry land. Left out: design surveys, emergency and damage reports, blasting, railway land, contractors' accounts, several parcels on one ticket, real maps, and any contact with the real service. Open: whether the real single-address form offers cancelling and extending to a household or sends it to the telephone. If it does, the App keeps both operations and marks them as its own. Also open: how a request sent late in the evening is dated, settled from the guide at collection.
- **License and external dependencies (required):** Own code and synthetic data under the repository licence. Rules are restated in my own words with links; no text, logo or figure of the reference service is shipped. Photographs and place names under their own recorded licences. Nothing is hosted elsewhere and no external service is needed at run time.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
