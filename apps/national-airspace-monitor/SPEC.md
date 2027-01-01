# National Airspace Monitor business rules

The code is the reference; this page gathers the rules in one place. Tool list: `FUNCTIONS.md`. Dataset rules: `dataset/README.md`.

## Time

Every read is evaluated at the run's virtual now. An advisory exists from its send time; an event from its first source (issuing advisory, status capture or run event); values in effect are the latest revision at or before now; a cancellation counts only from the send time of the cancelling advisory. Status is computed, never written: a ground stop past its end without an extension reads as `ended` (`ended_reason: expired`). While a status feed entry is still listed, its end is not shown. Records issued later than now are reported exactly like unknown IDs.

## Accounts

Travelers are separate accounts in one instance, each bound to one person in the run binding. Account tools take an optional `account_id` and default to the seed's active account. Followed airports, saved trips, alert preferences and alert history are App-modeled (the reference site has no accounts).

## Matching a saved leg (`src/matching.cjs`)

A leg is affected by an event when all of these hold:

1. **Airport and side.** The event is at the leg's departure airport (side `departure`) or arrival airport (side `arrival`). Ground stops, ground delay programs and closures affect both sides; a delay only the side of its direction; deicing only departures. Airspace flow programs have no airport and match no leg.
2. **Time.** The leg's scheduled time on that side is inside the event window known at now: from the start up to the end, or the cancellation if earlier. An event whose end is not known yet covers leg times up to 3 hours after now.
3. **Scope.** `full` applies to every leg. `general_aviation_only` (the LAX, SAN, LAS and EWR closures "TO NON SKED TRANSIENT GA ACFT") applies only to legs with `operation: general_aviation`. `aircraft_type`, `carrier_subset`, `aircraft_category` and `other_partial` apply to no saved leg, because a leg does not record the aircraft type, operating subcarrier or approach category. So scheduled airline legs match only full-scope events. `trips.get` lists legs excluded only by scope under `excluded_by_scope`, never as affected.

`trips.get` returns each leg with `matching_events`, `excluded_by_scope` and the dataset coverage of its dates (a leg outside the collected window has nothing to match, which is not the same as no disruption). Trip writes return `affected_now` but raise no alert themselves.

## Alerts (`src/alerts.cjs`)

Preferences: the event kind must be in the alert types; a ground delay program needs an average delay, a delay entry a maximum delay, at or above the threshold (an unknown value never meets it); ground stops, closures and deicing have no threshold.

Per traveler and event:

- **issue, extend, revise, update:** when the preferences allow, one alert per saved trip with newly affected legs (legs already alerted for this event are not alerted again). When no trip alert is raised, the traveler follows the airport and has had no alert for this event, one followed-airport alert. A traveler's first alert for an event has kind `issued`, later ones `updated`; `trigger` names the event step.
- **cancel, reopen, end, clear:** one `cleared` alert for each trip or followed airport alerted earlier for the event.

Matching runs on the traveler's state at the event time, so trips saved and airports followed during the run are reached. The seeded alert history is produced by the same rules over the corpus events up to the seed time (`tests/matching.cases.cjs` regenerates it and compares).

## Mail copies (`src/publisher.cjs`)

When the traveler has email on, each alert queues a copy in the outbox (`pending_delivery`). The publisher sends it through Messaging on `channel.email` (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, deep link `account-trip` for trip alerts and `airport` for followed-airport alerts) and records the outcome with `nam.notification.delivery_recorded`: `delivered`, `delivery_failed` (rejected, with the Messaging code) or `delivery_unknown`. The outcome is written only to the copy; the alert and the event stay committed. Messaging approves one publisher account per App, so copies of other travelers in the same instance are rejected with `source_identity_mismatch` and recorded as such.

## Events (`src/events.cjs`)

An event's `at` must be the virtual now. A refused event changes nothing.

**IDs written in advance.** An issuing event may carry its ID (`program_id`, `closure_id`, `delay_id`, `deicing_id`). Otherwise the App assigns `<prefix>-<airport in lower case>-<UTC date of the event start, yyyymmdd>-<k>` (prefixes `gs`, `gdp`, `cl`, `dly`, `dice`), where k is one more than the highest k already used with that prefix, airport and date by any corpus or run event, visible yet or not. A supplied ID must follow the same pattern (`invalid_id`) and be unused (`id_conflict`). A start that falls on the next UTC day takes that date (a BOS closure from 22:00 EST on Dec 20 is `cl-bos-20261221-k`).

**Follow-ups by ID.** `nam.ground_stop.extend`, `nam.ground_stop.cancel`, `nam.gdp.revise`, `nam.gdp.cancel` and `nam.airport.reopen` name their target. Refusals: `program_not_found` (unknown or not known yet), `program_mismatch` (other kind or airport), `program_not_active` (already ended), `invalid_event` (an extension that does not end later, a revision that changes nothing, a started program whose start would move, maximum below average).

**Resolved by airport.** `nam.delay.update` resolves the active delay of the airport and direction; `nam.deicing.end` the active deicing of the airport. No match: a delay update with delay creates a new entry, a zero delay or a deicing end is refused with `no_matching_event`. More than one match: refused with `ambiguous_match` naming the candidates, unless the optional `delay_id` or `deicing_id` picks one. `nam.deicing.start` while deicing is active is refused with `already_active`.

**Advisories.** An issuing or follow-up event may link `advisory_id`: an issued corpus advisory that names the airport (`advisory_not_issued`, `advisory_mismatch` otherwise), or a new ID `nam-adv-<UTC date of the event time>-NNN`, for which the App writes a run advisory in the ATCSCC format from the event values. `nam.advisory.publish` copies the text of a corpus advisory (`text_ref`) into a run advisory issued at the event time. Run advisories carry `provenance.kind: run_event`.

**Closures** keep the given reason text verbatim (`reason_text`) and take `scope` (default `full`).
