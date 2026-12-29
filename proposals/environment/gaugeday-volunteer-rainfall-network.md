# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Reference app or website / URL (required):** CoCoRaHS, the Community Collaborative Rain, Hail and Snow Network (https://www.cocorahs.org/)
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** Learning & research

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

**✍️ Your answer (required):** GaugeDay is a resettable, independently branded volunteer rainfall network, seen from one observer's account and modelled on CoCoRaHS only. Each morning the observer reads a rain gauge in the garden and reports what fell in the last 24 hours. Neighbours' reports stand beside theirs. The site accepts nearly any number, so an entry can be accepted and still be wrong.

**Core workflows**

| Workflow | Start → action → result | Error or control example |
| :--- | :--- | :--- |
| Daily report | No report for the date → amount, trace or "not measured", time and notes → report `filed` | A second report for the date is refused; the first is unchanged |
| Several days at once | Days without a report → first day, day of emptying, total → one accumulation over those days | A day that already has a daily report is refused with that date |
| Dry days | Open days of a month → tick days → one zero report for each | A day inside an accumulation is refused; no zero is filed |
| Correct a report | A filed report → new values and a reason → a new revision; the old one stays readable | An old version fails; both revisions stay as they were |
| Take back a report | A filed report → withdraw with a reason → the date is open again | A withdrawn report cannot be edited |
| Heavy rain as it happens | Rain, hail or snow now → significant weather report with its own time | It never fills the daily report for that day |
| Weekly condition report | A week → one of seven steps from severely dry to severely wet, categories and text | A second report for the week is refused; the first can be edited |
| Compare | A date and an area → neighbours' reports, station summary, open days | Reading changes nothing |
| Answer a data question | The coordinator asks about a value → confirm it or correct it → question closed | Confirming after the report changed is refused as out of date |

**Why it helps personal-agent tasks.** The right entry depends on what the person did, not on the number. After a holiday, 1.42 inches in the gauge can be one wet day or six days together. It depends on when the house-sitter emptied it, and that is in a text message. An observer who reads at 7:00 and one who read at noon owe different reports for the same rain. Another person writes "nothing" in a note both for a dry gauge and for a day they forgot, and only their habits tell which. Tasks can start from any of these and re-seed the account.

**Related proposals, checked on 2026-12-29.** I searched the list of 235 Environment proposals for CoCoRaHS, rain gauge and precipitation reports and found none. [#126](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/126) and [#123](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/123) deliver forecasts and alerts to a reader. [#543](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/543) and [#803](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/803), both mine, record sightings of birds and wildlife. Here the person files a measurement for every day, and gaps, zeros and sums over several days mean different things.

**Rules and their sources.** Pages were read on 2026-12-29 through a tool that may return a stored copy. Each value is checked again on the live page at collection.

| Rule | Value in the App | Source |
| :--- | :--- | :--- |
| What a daily report covers | The 24 hours before the reading | [NWS Nashville, CoCoRaHS FAQ](https://www.weather.gov/ohx/cocorahsfaq) |
| Reading time | Best at 7:00; between 5:00 and 9:00 for the daily map; other times are accepted and left off the map | [Measuring rain](https://www.weather.gov/media/epz/mesonet/CoCoRaHS-MeasuringRain.pdf) |
| Amount | Hundredths of an inch; "T" for a trace; the gauge holds 11 inches | Measuring rain |
| Several days | From the day after the last report to the day the gauge is emptied, with the time | [Multi-day form guide](https://media.cocorahs.org/docs/CT/Multi-Day%20Accumulationsv2%20-%20reporting.pdf) |
| One form for each date | A date is never on both forms | Multi-day form guide |
| Late reading | More than 4 hours after the usual time: no daily report that day, a two-day total the next day | Multi-day form guide |
| Rain on a known single day while away | A daily report for that date, filed late | [When away](https://www.weather.gov/media/epz/mesonet/CoCoRaHS-WhenAway.pdf) |
| Zeros | Useful, not compulsory; several days can be ticked in a month view | [Zeroes](https://www.weather.gov/media/epz/mesonet/CoCoRaHS-Zeroes.pdf) |
| Correcting | From "List/Edit My Reports", with a note | [Editing guide](https://www.weather.gov/media/aly/COCORAHS/How%20to%20Edit%20CoCoRaHS%20Data%20for%20Observers.pdf) |
| Significant weather report | Sent as things change; does not replace the daily report | [Reporting guidance](https://media.cocorahs.org/docs/CoCoRaHS_ReportingGuidance.pdf) |
| Condition report | Weekly, seven steps, ten categories | [Condition guide](https://media.cocorahs.org/docs/ConditionReportingGuide_2.0C.pdf) |
| Taking back a report, revision history, the coordinator's question | As in the table above | **App's own.** The guides I read describe editing but no deletion and no question form |

The late-reading rule is shown as advice beside the form and never blocks an entry, because the guide asks the observer to follow it and does not say that the site enforces it.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`), required and pinned, for two notices: a data question from the coordinator, and a receipt when an answer closes it. Calendar 1.3.0, Messages 1.0.0 and Notes 1.0.0 are optional and separate: the Agent reads them with their own tools to learn when the person was away or what a neighbour wrote. GaugeDay neither calls nor needs them.
- **Other apps and websites (required):** None at run time. A forecast App such as [#126](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/126) could later show a forecast beside the observer's own totals; that link is deferred and not promised.

### Integration details

- **Operations and access (required):** MCP and a web GUI over the same operations and the same state.

| Agent operation | Effect | Refusals |
| :--- | :--- | :--- |
| `gaugeday.stations.get`, `gaugeday.stations.nearby`, `gaugeday.reports.list`, `gaugeday.reports.get`, `gaugeday.reports.history`, `gaugeday.days.open`, `gaugeday.summary.get`, `gaugeday.conditions.list`, `gaugeday.questions.list` | Read | `not_found` |
| `gaugeday.daily.file` | One daily report for one date | `date_taken`, `future_date`, `invalid_amount` |
| `gaugeday.accumulation.file` | One total over two or more days | `date_taken` with the dates, `invalid_range`, `future_date` |
| `gaugeday.zeros.file` | Zero reports for a list of dates, all or none | `date_taken` with the dates |
| `gaugeday.reports.correct` | A new revision with a reason | `withdrawn`, `invalid_amount`, `date_taken` |
| `gaugeday.reports.withdraw` | The dates are open again | `already_withdrawn` |
| `gaugeday.weather_event.file` | One significant weather report | `invalid_amount`, `future_date` |
| `gaugeday.conditions.file`, `gaugeday.conditions.correct` | One condition report for a week, or its next revision | `week_taken`, `invalid_scale` |
| `gaugeday.questions.confirm` | Closes a question and leaves the value as it is | `question_closed`, `report_changed` |

Every write takes `request_id` and, for an existing record, `expected_version`. Setup, events and reset are for Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. They are not on the Agent's connection and the GUI has no control for them. There is no reviewer console.
- **State and lifecycle (required):** App state is stations, neighbours' reports, scale and categories. Account state is one observer, one station and its reports, keyed by the shared `person_id`. Run state is what the Agent files, corrects or withdraws.

| Record | Transition | Cause |
| :--- | :--- | :--- |
| Daily, accumulation, zero | new → `filed` | The matching file operation |
| The same | `filed` → `filed`, next revision | `reports.correct` |
| The same | `filed` → `withdrawn`, dates open | `reports.withdraw` |
| Question | new → `open` | Event `question.opened` |
| Question | `open` → `answered` | `questions.confirm`, or `reports.correct` on the report in question |

A write returns a receipt with record ID, revision and version. The same `request_id` with the same arguments returns the first receipt; with other arguments it fails `idempotency_conflict`. An old `expected_version` fails `stale_version`. A refusal changes nothing. A day is a station day in the station's time zone, measured against `ctx.virtual_now`. No state changes merely because time passes. Reset restores this App instance and its clock to the loaded seed; notices already delivered to Mail stay there.
- **Events and notifications (required):** Incoming, from Infra: `gaugeday.neighbour_report.added`, `gaugeday.neighbour_report.corrected` and `gaugeday.question.opened`. Example, with invented content:

```json
{"event_id":"evt-question-001","at":"2026-11-16T15:00:00-07:00","operation":"gaugeday.question.opened","payload":{"station_id":"station-focus","report_date":"2026-11-14","text":"Your 4.20 is ten times the stations around you. Could you check the decimal point?"}}
```

The event finds the report by station and date, so it can be written before the run. No filed report for that date gives `no_match`, and nothing changes. A repeated `event_id` with the same content returns the first receipt. Outgoing: `channel.email` to Mail's `mail.receive_notification`, payload `urn:pale:email-payload:1`. The business write commits first. A failed notice is retried with the same message ID; an unknown outcome is settled by reading the receiving mailbox. This message was checked against Mail 1.3.0's `router-message.schema.json` on 2026-12-29 and is valid:

```json
{
  "specversion": "1.0",
  "id": "evt-question-001",
  "source": "urn:pale:app:gaugeday",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-16T15:00:00-07:00",
  "subject": "question-001",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-observer-001"
    },
    "source_object": {
      "app_id": "gaugeday",
      "account_id": "person-observer-001",
      "object_type": "question",
      "object_id": "question-001"
    },
    "content": {
      "title": "GaugeDay: a question about November 14",
      "body": {
        "format": "text/plain",
        "text": "Your 4.20 is ten times the stations around you. Could you check the decimal point? Please confirm or correct the report in GaugeDay."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```
- **Shared data and dependencies (required):** Shared identifiers: `person_id` from the run's binding, `station_id`, `report_id` and `question_id`. No attachments in v1. The pictures are weather photographs and one drawing of a gauge made for the App, served as static files with source, author, licence and date in a manifest. The package runs on its own with only the shared runtime and Mail 1.3.0.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

Follow the [field-level guidance](../../docs/submission-evidence.md#public-facts-and-private-fields). Retain sourced public business facts where permitted, including small merchants, store locations and business contacts. Generate private account and transaction data. Use only relevant, permitted public display names as shown. Plan to redact personal and session details from screenshots and keep raw captures local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Six views: home with today's entry, my reports (list and month), several-days form, nearby reports, condition reports, station summary. Reference pairs: [home](https://www.cocorahs.org/), [daily reports](https://www.cocorahs.org/ViewData/ListDailyPrecipReports.aspx), [multiple-day reports](https://www.cocorahs.org/ViewData/ListMultiDayPrecipReports.aspx), [condition reports](https://www.cocorahs.org/ViewData/ListConditionMonitoringReports.aspx) and [station summary](https://www.cocorahs.org/ViewData/StationPrecipSummary.aspx). The entry forms are behind the observer's sign-in: N/A, with the public guides above for manual review only. | Every workflow in section 2 in a real browser, with start, action, result and one error path, tied to the MCP read of the same record. A layout run over the five public pairs with an average of at least 0.5. No dead controls. | 4–5 |
| Data and image collection | Public daily and multiple-day reports for about 24 stations in one county (planned: Larimer County, Colorado, where the network began) from 2025-01-01 to the day of collection: up to about 17,500 station days, plus the county's condition reports. Kept: station number, date, time, amounts. Left out: observers' notes, because they can hold personal details. The site's footer states CC BY 4.0 unless noted otherwise; its Data Usage Policy is read and followed before anything is collected. About 12 licensed photographs. | Source URL, query and collection date for each file; counts by station and month; missing days shown as missing and never as zero; broken-picture check. The network's export service could not be opened from the machine I wrote this on, so if it is closed to scripts, the public list pages are used and the number of stations is reduced. | 2.5–3 |
| Synthetic data and assets | The focus observer and the observer's own station, clearly numbered outside the real series: about 640 report days from 2025-01-01 to 2026-12-31 with two trips, five accumulations, eleven corrections and about 60 condition reports. Amounts follow the real stations nearby with a small random difference. Real days after collection are filled from the station's own earlier values and labelled. | A table by month and source with `real`, `filled` and `synthetic` counts; no date on two forms; focus totals within a stated range of the neighbours except where a planned mistake sits. The seed stays under the 2 MiB request limit; a check fails above 1.8 MiB. The small smoke fixture is separate. | 1.5–2 |
| App integrations | Mail 1.3.0: two notices, one direction. Calendar, Messages and Notes are read by the Agent through their own tools and are shown in one demonstration only. | The notice read back in the receiving mailbox with its ID; a retry that leaves one copy; a denied and an unknown outcome; the report unchanged in all three. | 1 |
| Validation and reset | Business tests for each row of the workflow table and each refusal; public-runtime MCP tests; loading the full seed; reset after a run with writes; a count of distinct report dates for tasks that reuse the data, in `America/Denver`. | Commands, versions and reports under `evidence/`, with an index that links each workflow to its screenshots, tests and Mail result. | 1.5–2 |

- **Milestones, owners and dependencies (required):** Owner Jerry391, in this order: (1) approval; (2) check of the live pages and of the data policy; (3) collection and seed; (4) operations and transitions; (5) GUI and layout pairs; (6) Mail demonstration; (7) validation and evidence. Mail 1.3.0 is on `main`; no other dependency. The first version is due 14 days after approval, so approval of several of my Environment proposals at once would need an agreed order.
- **Resources and total effort (required):** 10.5–13 person-days, one author. No paid data and no generation cost. Storage well under 100 MB; local or CI compute.
- **Scope boundary and open questions (required):** v1 has one observer, one station, inches and one county. Left out: hail pads, soil moisture, evapotranspiration, frost and snow-crystal reports, station sign-up, maps drawn from tiles, and any contact with the real network. Snowfall and snow depth can be read on real reports but not filed in v1. Open: the exact text of the entry form, settled from the public guides and a screenshot by the author if an account is available; and whether the usual hour for a late reading should be a setting of the account or fixed at 7:00.
- **License and external dependencies (required):** Own code and synthetic data under the repository licence. Collected reports under the network's stated licence with attribution in the App and the manifest; if the Data Usage Policy forbids redistribution, the package ships the collection script and a synthetic replacement. No network name, logo or endorsement is used in the App. Nothing is hosted elsewhere and no external service is needed at run time.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
