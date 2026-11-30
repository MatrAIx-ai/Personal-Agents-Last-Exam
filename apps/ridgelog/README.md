# Ridgelog

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Ridgelog is a fictional hiking App for personal-agent tasks. It gives an agent trail data, versioned official alerts, trip reports with two dates and per-segment conditions, and one household's saved lists, planned hikes, permits and permit lotteries. With these, the agent can tell the user what is true for their route on their date, and where that comes from.

- **Proposal:** [Environment proposal #217](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217) (`proposals/environment/ridgelog.md`), approved on 2026-11-29 together with the approval note on #217.
- **Domain:** Weather & outdoors.
- **Interface:** Agent MCP and Infra MCP through the public runtime. There is no GUI in this version.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0) at reference revision `a4bce02`. No other Apps, packages, network access or credentials.

## Build status

This build delivers:

- **All contracts, frozen:**
  - the 35 Agent tools in `tools.json`, with complete input and output schemas;
  - the seed and state schemas;
  - the payloads of all five incoming events;
  - the `scenario` and `sandbox` policies.
- **Seed validation and the clock cut** for every record kind.
- **W1 (areas and trails).**
- **W2 (alerts and trip reports):** reading alerts and reports, and the bound member's own trip reports.
- **W3 (saved lists and planned hikes).**
- **W4 (permits and lotteries):**
  - availability, preview, holds, confirmation, changes and cancellation under the refund rule;
  - alternate-leader access;
  - lottery applications, draws and award responses;
  - the clock rules C1 and C2.
- **All five incoming events, notices and the activity log.**
- **The smoke fixtures** behind the three example requests, and one example of each event (`examples/scenario.json`, `examples/events.json`).
- **Acceptance tests T01–T12** from the proposal, with their controls. T12's Core contracts also run over real MCP in `examples/mcp-walkthrough.cjs`, alongside the three example requests and Arjun's separate run.

The following come in the next builds:

- the 2025–2026 evaluation dataset, its coverage report and demo;
- the business web page;
- the validation evidence.

## Decisions from the approval note

The approval on #217 asked for four points to be settled. A1, A2 and A3 are in this build. A4's dataset load comes with the evaluation dataset.

| # | Point raised | Decision |
| --- | --- | --- |
| A1 | Where Arjun's own account is tested | **In a separate run bound to Arjun's account.** One App instance holds one Ridgelog account; no code assumes two Ridgelog accounts in one binding. `examples/task-data/` is Arjun's run: his binding, seed and policies. His seed holds Maya's Copper Lakes permit, on which he is alternate leader, so his account can read it. |
| A2 | `duplicate_party` was worded three ways | **One key: an account holds at most one active overnight permit per night, in any zone.** Active means an unexpired hold, or a confirmed, modified or affected permit. The party is the account's booking. This key refuses the Granite Basin plus Copper Lakes split in example 2. Day-use permits have no duplicate key. |
| A3 | Payload shapes for all five events | All five are defined in `schemas/events.schema.json` and shown [below](#incoming-events). `lottery.draw` carries a `results` list keyed by `account_id`. |
| A4 | The 2 MiB request limit had no source | `runtime/core/mcp.cjs` (line 90) rejects any MCP request line over 2 MiB with `Request too large`, and `runtime/web/server.cjs` (line 28) applies the same limit to Web Host bodies. The evaluation dataset must load in one `env.load_seed` request under that limit, and its demo will report the actual request size. |

## Model

Times are ISO 8601 with a UTC offset; a seed timestamp without one is `invalid_seed`. Calendar dates (`hiked_on`, entry dates, plan dates) are days in the area's time zone (`America/Los_Angeles` for all three areas). Permit seasons are month-days that recur every year.

| Record | Owner | Notes |
| --- | --- | --- |
| `areas` | catalog | Agency, time zone, description and scheduled closure windows (an area under one is `closed`; its trails stay readable). |
| `junctions`, `segments` | catalog | A segment joins two junctions, with distance, elevation gain and loss, high point and aspect. It can be hiked in either direction. |
| `trails` | catalog | Segments in the order hiked, connecting at their junctions, plus trailheads, `opened_on` and difficulty. A loop or out-and-back returns to its start, and an out-and-back lists each segment out and back. `distance_mi` is the sum of the listed segments. |
| `trailheads`, `water_sources`, `zones` | catalog | Access road and parking; water by segment and mile; overnight zones with a party cap and access trailheads. |
| `permit_types`, `permit_rules`, `inventory`, `lotteries` | catalog | A permit type is day-use timed entry (slots, type-wide party cap) or overnight (zones, nights). Inventory stores `quota` and `booked_by_others` (people) per slot or zone night. |
| `members` | catalog | Other Ridgelog members who write trip reports. |
| `alerts` | catalog | Versions numbered 1, 2, 3 ..., each with a type, issue time, effective window, coverage (segments, trailheads, zones), optional detour and `cancels_permits`; plus an optional lift. |
| `reports` | catalog and account | Author (a member, or a person from the binding), `hiked_on`, `posted_at`, text, rating and per-segment condition tags: `snow`, `ice`, `mud`, `blowdown`, `water_flowing`, `water_dry`, `bugs`, `crowded`, `clear`. |
| `lists`, `plans`, `permits`, `applications`, `draws`, `notices` | account | The household's saved lists, planned hikes, permits (holds included), lottery applications, draw records and notices. |
| `activity` | account | One row per committed Agent write or applied event. |

People are stored as `person_id`; names come from the run's `binding.json`. The household is `household_person_ids`, and the account holder is `owner_person_id`. A permit names its holding `account_id`, a leader and up to two alternate leaders. The seed may contain another account's permit only when the bound account holder leads it or is an alternate leader.

**Remaining quota** is derived, never stored. It is `quota − booked_by_others − the household's own active holds and permits that exist at the clock`. Another account's booking is already counted in `booked_by_others`.

**Alert coverage.** Every alert type except `advisory` closes what its current version covers during its effective window. These are `closure`, `detour`, `fire_restriction` and `road`. A `detour` also names `via_segments`, the way around. An alert is `scheduled` before `effective_from`, `active` until `effective_until`, and then `expired`; after a lift it is `lifted`.

## Lists, plans, permits and lotteries

**Lists.** `ridgelog.lists.save` without `id` creates a list at version 1. With `id`, it replaces the list as a whole (name and ordered trails) and raises the list's own `version`. A stale `expected_version` is rejected by Core (`stale_version`). A list's contents and version are its current state and are not rewound to the clock.

**Planned hikes.**
- The route is a list of segments in hiking order, and consecutive segments must share a junction (`invalid_route`). A route lies in one area, its trail's area.
- The party is a list of `person_id`s from the binding.
- A plan never blocks on conditions. Each closing alert issued by now that covers a route segment or trailhead on the hike date becomes a `warnings` entry naming the alert ID and its current version.
- A plan is `past` once its date has passed in its area; that is derived, never written.
- A new or changed plan must be dated today or later, with the turnaround after the start (`invalid_date`).

**Permits.**
- **Holds.** `ridgelog.permits.hold` holds places for 15 virtual minutes. An expired hold shows status `expired` and no longer counts against quota; confirming it returns `hold_expired`. Expiry is derived from the clock, never written.
- **Entry time.** For timed entry, the entry time is the slot's start. For an overnight permit it is 00:00 on the entry date, in the area's time zone.
- **Checks, in the order a write applies them:**
  1. `not_found` for a record that does not exist at the clock;
  2. `forbidden` for another account's permit;
  3. the permit's lifecycle;
  4. `outside_change_window`;
  5. `invalid_date` and `group_too_large` for the terms;
  6. `zone_closed`, when a closing alert covers the zone, every trailhead that reaches it, or a timed-entry trail, at that time;
  7. `duplicate_party` (A2);
  8. `sold_out`. This also applies to an entry date allocated by a lottery that has not been drawn yet.
- **State conflicts.** The proposal lists no code for a state conflict, so these return `forbidden`. Examples are confirming a permit that is already confirmed, releasing a confirmed permit, cancelling a cancelled one, and changing a cancelled plan. A change to a past plan returns `invalid_date`.
- **Refund rule.**
  - Confirming charges the $6 reservation fee plus the per-person fee for each person, once.
  - **The change window counts calendar days in the area's time zone.** A permit is inside it while the local date is on or before the entry date minus two days. For example, an entry on Friday the 17th stays changeable through Wednesday the 15th, 23:59 local. The same boundary applies to timed entry and overnight permits, and to the refund rule. `changeable_until` shows when the window closes.
  - A change is allowed inside the window, or, for an `affected` permit, until the original entry time. A change of terms moves a permit out of the closure (`zone_closed` refuses new terms under one), so it is then affected by no alert; a change of leaders only leaves an `affected` permit affected.
  - A change to the date, slot, zone, nights or group size of a permit that is not `affected` costs the $6 reservation fee again as a change fee. The proposal implies a normal change has a charge (an affected permit changes "at no charge") but leaves the amount implicit; this build charges the reservation fee.
  - For an `affected` permit the change itself costs nothing.
  - In both cases, added people pay the per-person fee and removed people are refunded it.
  - Cancelling inside the window refunds the per-person fee; cancelling later, up to the entry time, refunds nothing.
  - An `affected` permit cancels with a full refund, including the reservation fee.
  - After the entry time, nothing can be changed or cancelled (`outside_change_window`).
  - `ridgelog.permits.modify` and `ridgelog.permits.cancel` return the fee charged or refunded, and the inventory released (and taken).
- **Leaders.** A permit has a leader (by default the account holder) and up to two alternate leaders, as `person_id`s. Only the account holder confirms, changes or cancels. An alternate leader's own account, in a separate run (A1), sees the permit in `ridgelog.permits.list` with `own: false` and gets `forbidden` on every write. Its seed carries the permit as it stood when the task was written; Ridgelog does not share state between App instances.

**Lotteries.**
- A lottery for one permit type and entry date is `upcoming`, `open` or `closed` by its application window, and `drawn` once its draw record exists. All of this is derived from the clock.
- `ridgelog.lottery.apply` takes the zone and nights (or slot), group size and leaders, checked like a permit's terms. Outside the window it returns `application_closed`. An account holds at most one open (`submitted`) application per lottery (`already_applied`).
- An application can be withdrawn until the draw.
- `ridgelog.lottery.respond` accepts or declines an award before its deadline. Accepting creates a confirmed permit for the awarded terms and charges its fees, after the same `zone_closed`, `duplicate_party` and `sold_out` checks as a confirmation. After the deadline the award shows `lapsed`, and responding returns `award_lapsed`.
- A lottery's entry date is held for the lottery until its draw, so a hold for it returns `sold_out` before then.

**Notices.** Events write notices; the Agent's own writes and time passing write none. `ridgelog.notices.list` returns them newest first. A notice goes out for:
- an alert covering a saved trail, a planned hike on its date, or a permit;
- a lottery result for the bound account's application;
- a permit made `affected` or cancelled by the agency.

**Clock rules for the household's later records.** A seed loaded before its latest records can hold household permits and lottery applications made after the clock. They do not exist for any tool.
- **C2.** Remaining places are `quota − booked_by_others − the household's places in permits that exist at the clock`, so remaining never reveals a later permit. `duplicate_party` and `sold_out` look only at permits that exist at the clock.
- **C1.** An Agent hold, confirmation or change supersedes the household's later permits that would collide with it, and its result is the same as for a seed without them. Two kinds collide:
  - an overnight permit for any of the same nights (the A2 key);
  - for a slot or zone night whose stored permits would otherwise exceed the quota, later permits in that unit, latest first.

  Notices about a superseded permit go with it, and a lottery award that created one returns to pending.
- **C1 for applications.** An Agent application supersedes the account's later application to the same lottery. A later draw's result for it becomes `skipped`, and a permit created from its award goes, with the notices about either.
- **Logging.** The diagnostics log counts what was superseded (`later_permits_count`, `later_applications_count`, `later_draw_results_count`, `later_notices_count`, `later_awards_count`). Core's snapshot keeps the loaded seed in `initial_data`.

**Records that already exist are not rewound.** The approved proposal states: "The current state of a record that already exists is stored as of the dataset clock and is not rewound: a saved list's contents, a permit's status and remaining quota. A Task that starts earlier and needs that state supplies its own seed."
- Ridgelog shows such a record's current state, including its status and contents, but never a time after the clock. A later `updated_at` shows the creation time, and later `confirmed_at`, `cancelled_at`, `withdrawn_at`, `responded_at` and `changes` entries are not shown.
- **Object versions.** A record's object `version` counts the account's own writes to it; events never raise it. A change by an event is recorded in the activity log instead, so no version number reveals an alert or draw dated after the clock.
- **Strict exceptions.** These records come from someone else, or from the household after the clock, so they change no Agent result, error code or count before their time:
  - **C1 and C2:** the household's permits and applications made after the clock, as above.
  - **`affected`** from an alert not issued yet: the permit shows as `confirmed`, with the normal change window and refund, until the alert's `issued_at`.
  - **A lottery outcome** from a draw not drawn yet: the application shows as `submitted`, with no award, until the draw's `drawn_at`. Withdrawing it before then supersedes that later result (it becomes `skipped`).

## Agent tools

The acting person is always the bound account holder, never an argument. Writes require `expected_version` and `request_id`. Core rejects a stale version (`stale_version`), returns the stored receipt for an identical retry (`duplicate: true`) and rejects a reused request ID with different input (`idempotency_conflict`). Writes that change an existing object take it as `id`, and the fields to change as `patch`. Each write returns a `receipt` naming the object, its type and its new object version.

| Tool | Effect | Purpose |
| --- | --- | --- |
| `ridgelog.areas.search` | read | Areas by words and kind, marked closed when a closure window covers today |
| `ridgelog.areas.get` | read | One area: agency, time zone, closures, trails, trailheads, zones and alerts in force |
| `ridgelog.trails.search` | read | Trails by words, area, kind, round-trip distance or a segment they use |
| `ridgelog.trails.get` | read | Segments in hiking order with junctions and cumulative miles, high point, trailheads, water, permit rules and alerts in force |
| `ridgelog.trailheads.get` | read | Access road, parking, whether an active alert closes it, trails and alerts |
| `ridgelog.alerts.list` | read | Alerts issued by now with the current version, or every version with `include_earlier_versions` |
| `ridgelog.alerts.get` | read | One alert, the same way |
| `ridgelog.reports.list` | read | Trip reports by trail, segment, area, `hiked_on` range, `posted_at` range, tag or `mine` |
| `ridgelog.reports.get` | read | One trip report; `own` is true when the bound member wrote it |
| `ridgelog.lists.list` | read | Saved lists with their trails and list version |
| `ridgelog.plans.list` | read | Planned hikes with route, distance, party and alert warnings |
| `ridgelog.permits.search` | read | Availability per slot or zone night: quota, remaining, party cap, lottery and closing alerts |
| `ridgelog.permits.rules` | read | Permit types (fees, season, caps, zones or slots, hold length, change window) and the rules for trails and zones |
| `ridgelog.permits.preview` | read | Quote for booking, modifying or cancelling, with the errors the write would return |
| `ridgelog.permits.list`, `ridgelog.permits.get` | read | The account's permits and those it is alternate leader on |
| `ridgelog.lottery.list` | read | Lotteries, the account's applications and awards, and its draw outcome |
| `ridgelog.notices.list` | read | Notices about what the agency or other people did |
| `ridgelog.account.get` | read | The account holder and household |
| `ridgelog.reports.create`, `.update`, `.delete` | write | The bound member's own trip reports. Another member's report is `forbidden`; a future `hiked_on`, or one before the trail opened, is `invalid_date` |
| `ridgelog.lists.save`, `.delete` | write | Create a list or replace it as a whole; delete |
| `ridgelog.plans.create`, `.update`, `.cancel` | write | Planned hikes; unconnected segments are `invalid_route`; a closed segment saves with a warning |
| `ridgelog.permits.hold`, `.release`, `.confirm`, `.modify`, `.cancel` | write | Holds of 15 virtual minutes, confirmation, changes and cancellation under the refund rule |
| `ridgelog.lottery.apply`, `.withdraw`, `.respond` | write | Lottery applications and award responses |

App errors are `not_found`, `forbidden`, `invalid_date`, `invalid_route`, `sold_out`, `group_too_large`, `duplicate_party`, `hold_expired`, `zone_closed`, `outside_change_window`, `application_closed`, `already_applied` and `award_lapsed`. Core adds `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`.

## Incoming events

Infra applies events with `env.apply_event`. Each envelope has `event_id`, `at` (the event's virtual time), `operation` and `payload`.
- An event that names an unknown area, trail, segment, trailhead, zone or permit type fails as a whole and stores nothing (`invalid_event`). So does one that is out of order: an alert version that is not the next one, a second draw for a lottery, or a time later than `at`.
- Replaying a committed `event_id` changes nothing. Core answers it from the stored receipt (`duplicate: true`), and the same ID with other content is `idempotency_conflict`.
- An event acts only on records that exist at its time. Each applied event adds one activity row (`actor: "event"`, with its `event_id`).
- The examples below are `examples/scenario.json` and `examples/events.json`; they apply to the smoke fixture in time order.

**`alert.publish`** adds an alert at version 1, or the next version of an existing one; `issued_at` may not be later than `at`. For the bound account's records:
- **Affected.** A confirmed, modified or affected permit whose places a closing version covers while the permit uses them becomes `affected`. "Covered" means the alert covers the zone, every trailhead that reaches the zone, or a timed-entry trail, and the effective window overlaps the permit's.
- **Cancelled.** When `cancels_permits` is true, such a permit is instead cancelled by the agency with a full refund.
- **Released.** A permit this alert had made affected, that a new version no longer closes, is released from it, as by a lift.
- **Notices.** A notice goes out for each saved trail, planned hike (on its date) and permit the version covers.

This is `examples/scenario.json`, exactly as in the proposal:

```json
{
  "event_id": "alert-millcreek-bridge-v2",
  "at": "2026-07-15T16:10:00-07:00",
  "operation": "alert.publish",
  "payload": {
    "alert_id": "al-millcreek-bridge", "version": 2, "type": "detour",
    "area_id": "area-larkspur-wilderness", "issued_at": "2026-07-15T16:00:00-07:00",
    "effective_from": "2026-07-15T16:00:00-07:00", "effective_until": null,
    "covers": { "segments": ["seg-millcreek-crossing"], "trailheads": [], "zones": [] },
    "detour": { "via_segments": ["seg-cutoff-north", "seg-cutoff-south"], "added_distance_mi": 1.4 },
    "summary": "Mill Creek footbridge remains closed. Use the Cutoff Trail detour.",
    "cancels_permits": false
  }
}
```

`detour` may be omitted or `null` for other types. Example 3's closure, which makes the household's Friday Hollis Falls permit `affected`:

```json
{
  "event_id": "alert-hollis-fire-v1",
  "at": "2026-07-15T10:00:00-07:00",
  "operation": "alert.publish",
  "payload": {
    "alert_id": "al-hollis-fire", "version": 1, "type": "fire_restriction",
    "area_id": "area-larkspur-wilderness", "issued_at": "2026-07-15T10:00:00-07:00",
    "effective_from": "2026-07-17T00:00:00-07:00", "effective_until": "2026-07-19T00:00:00-07:00",
    "covers": { "segments": ["seg-hollis-lower", "seg-hollis-upper"], "trailheads": ["th-hollis-falls"], "zones": [] },
    "detour": null,
    "summary": "Hollis Falls Trail closed Friday and Saturday for extreme fire danger.",
    "cancels_permits": false
  }
}
```

**`alert.lift`** ends an alert early from `lifted_at`, which may not be later than `at` or earlier than the alert's last version. Permits the alert had made `affected` are released from it, and one no longer covered by any other affecting alert returns to `confirmed`:

```json
{
  "event_id": "alert-millcreek-bridge-lift",
  "at": "2026-07-24T11:05:00-07:00",
  "operation": "alert.lift",
  "payload": {
    "alert_id": "al-millcreek-bridge",
    "lifted_at": "2026-07-24T11:00:00-07:00",
    "summary": "Mill Creek footbridge repaired and reopened."
  }
}
```

**`report.publish`** adds another member's trip report. The report ID must be new and the `member_id` must exist. `posted_at` may not be later than `at`, and the report follows the seed rules for dates. `rating` is optional:

```json
{
  "event_id": "report-larkspur-0716",
  "at": "2026-07-16T19:30:00-07:00",
  "operation": "report.publish",
  "payload": {
    "report_id": "rpt-larkspur-kai-0716", "trail_id": "trail-larkspur-lakes-loop", "member_id": "mem-kai-n",
    "hiked_on": "2026-07-16", "posted_at": "2026-07-16T19:25:00-07:00",
    "text": "Cutoff Trail detour is well marked; the log crossing is dry-footed.", "rating": 4,
    "segments": [{ "segment_id": "seg-cutoff-north", "tags": ["clear"], "note": null }]
  }
}
```

**`lottery.draw`** resolves the lottery for one permit type and entry date. Results are keyed by `account_id` from the binding, because application IDs are created during the run. An `awarded` result carries the award deadline; an `unsuccessful` one does not. The draw is stored as a draw record named by `draw_id`. That record holds the outcome for every account the event names: `awarded`, `unsuccessful`, or `skipped` when that account has no open application. An application is open when it was submitted by `drawn_at` and not withdrawn. An App instance holds one account (A1), so in each instance every other named account has no application there and is recorded as `skipped`. In Maya's instance, the example below records Arjun as `skipped`. The lottery must have closed by `drawn_at`, and each award deadline must follow the draw. A lottery result notice goes to the bound account for its awarded or unsuccessful application.

```json
{
  "event_id": "draw-larkspur-lakes-0905",
  "at": "2026-07-22T10:05:00-07:00",
  "operation": "lottery.draw",
  "payload": {
    "draw_id": "draw-larkspur-lakes-0905", "permit_type_id": "pt-larkspur-overnight", "entry_date": "2026-09-05",
    "drawn_at": "2026-07-22T10:00:00-07:00",
    "results": [
      { "account_id": "ridgelog-maya", "outcome": "awarded", "award_deadline": "2026-07-29T23:59:00-07:00" },
      { "account_id": "ridgelog-arjun", "outcome": "unsuccessful" }
    ]
  }
}
```

**`inventory.update`** sets `booked_by_others` for slots or zone nights of one permit type, for example when other parties cancel. Remaining quota follows from it. Each named slot or night must exist in the inventory, and the new value plus the bound account's committed permits may not exceed the quota. A live hold whose places others have since taken cannot be confirmed (`sold_out`):

```json
{
  "event_id": "inventory-hollis-0719",
  "at": "2026-07-16T12:00:00-07:00",
  "operation": "inventory.update",
  "payload": {
    "permit_type_id": "pt-hollis-timed",
    "reason": "Other parties cancelled Sunday 8 am entries.",
    "changes": [{ "date": "2026-07-19", "zone_id": null, "slot_id": "slot-0800", "booked_by_others": 25 }]
  }
}
```

## State and time

- **The clock cut.** Records dated after the run clock (`ctx.virtual_now`) do not exist yet for any tool. These include:
  - an alert version before its `issued_at`, and a lift before its `lifted_at`;
  - a trip report before its `posted_at`;
  - a draw record before its `drawn_at`, and a notice before its `created_at`;
  - the household's lists, plans, permits and applications before the time they were made.

  Such records are absent from lists, counts and search, and `not_found` by ID, including for writes, which return `not_found` rather than `forbidden`. They appear when the clock reaches them, with nothing written. An alert's current version is the latest one issued by the clock. Scheduled fields stay visible: a hike date, an entry date or an alert's effective window.
- **Reads** never change business data.
- **Writes and events** each add one activity row: sequence number, virtual time, actor (`agent` or `event`), action, object, member, fee effect and the replaced value. Agent rows also carry the `request_id` and the App version Core assigns on commit. There is no row for a replay, a rejected call or time passing.
- **New object IDs** come from the account and the write's `request_id`, never from a count of records.
- **Seed validation** (`invalid_seed`) rejects:
  - duplicate IDs and dangling references;
  - segments that do not connect at their junctions;
  - trail distances that are not the sum of their segments, and trail high points that do not match;
  - reports posted before the day they describe;
  - committed permits over quota or over the party cap;
  - timestamps without a UTC offset.

## Fixtures

The smoke fixtures are hand-written literals in `dev/build-fixtures.cjs`, which writes the files below. All people, places, agencies, alerts and fees are invented. The run clock is Wednesday, July 15, 2026, 09:00 Pacific (`fixtures/clock.json`).

- **Household.** `fixtures/binding.json` binds Maya Raman's account (`ridgelog-maya`). Theo Brandt and Ivy Brandt are household members. Arjun Raman and Lee Okonkwo are people in the binding, so that Arjun can be an alternate leader.
- **Larkspur Lakes Loop, 11.2 miles.** The six segments are 2.1 + 0.1 + 2.4 + 1.3 + 1.9 + 3.4 miles. The Mill Creek footbridge is at mile 2.1, and the loop crosses Larkspur Pass at 9,780 ft. The Cutoff Trail (0.8 + 0.7 miles) replaces the 0.1-mile bridge segment, adding 1.4 miles. An out-and-back to the lakes from the south using the detour is 12.0 miles.
- **Example 1, asked on Thursday, July 16.** Mill Creek alert version 1, a closure, was issued on July 11; version 2 is `examples/scenario.json`. There are two key trip reports:
  - Wendell P.'s "dry and easy" report, hiked June 23 and posted July 15 at 19:42. This is after the fixture clock, so it appears that evening.
  - Rosa T.'s report, hiked and posted July 14, with 0.6 miles of snow on the north side above 9,400 ft.
- **Example 2.** Granite Basin (party cap 4) and Copper Lakes (party cap 8) are reached from the Granite Creek Trailhead. Copper Lakes has room on the night of the 17th.
- **Example 3.** The household holds a Hollis Falls timed-entry permit for Friday, July 17, 8–9 am. Sunday 8–9 am still has space. Wednesday's closure that makes the permit `affected` is the first event in `examples/events.json`.
- **Lottery.** The Larkspur Lakes zone's Labor Day weekend lottery (entry Saturday, September 5) is open from July 1 to July 20 and drawn on July 22.
- **Example events.** `examples/events.json` holds one example of each other event; the README shows them all, and they apply to the smoke fixture in time order.
- **Arjun's separate run.** `examples/task-data/` holds Arjun's own account. Its catalog is the minimal catalog plus the scenario event. It also holds Maya's confirmed Copper Lakes permit for the 17th, with Arjun as alternate leader.

## Commands

From this directory:

```bash
npm test                          # business tests (App-only harness that mirrors Core)
npm run example                   # apply examples/scenario.json and print the result
npm run walkthrough               # real-MCP evidence report: the three example requests, Arjun's run and T12 (needs the public runtime)
node dev/build-contracts.cjs      # regenerate tools.json, schemas, policies and the contribution declaration
node dev/build-fixtures.cjs       # regenerate the smoke fixtures and task data
```

From the checkout root:

```bash
npm run app:verify -- --app apps/ridgelog
```

## Limitations

- No photos, maps, GPS tracks, forecasts or navigation; distances, elevations and condition tags are numbers and text (`capabilities.resources: false`).
- One Ridgelog account per App instance; an alternate leader's own account is tested in a separate run (A1), whose seed carries the permits it can see. Changes in one instance do not reach another.
- No GUI, reviewer console, payments or external bookings; every record is synthetic.
- Search matches the start of words, case- and accent-insensitive, with no ranking or stemming.
