# Ridgelog

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Ridgelog is a fictional hiking App for personal-agent tasks. It gives an agent trail data, versioned official alerts, trip reports with two dates and per-segment conditions, and one household's saved lists, planned hikes, permits and permit lotteries. With these, the agent can tell the user what is true for their route on their date, and where that comes from.

- **Proposal:** [Environment proposal #217](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217) (`proposals/environment/ridgelog.md`), approved on 2026-11-29 together with the approval note on #217.
- **Domain:** Weather & outdoors.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page (`gui/`) on the public Web Host ([Web page](#web-page)).
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0) at reference revision `a4bce02`. This branch merges `main` at `4d815e7`, which leaves Core unchanged and adds Web Host routes; the page uses its icon route (`/favicon.svg`). No other Apps, packages, network access or credentials.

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
- **The 2025–2026 evaluation dataset** (`data/evaluation/`), its generator, consistency and realism checks, coverage report and real-MCP demo ([below](#evaluation-dataset-2025-01-01-to-2026-12-31)).
- **The business web page** (`gui/`) for the public Web Host, with a browser acceptance test ([below](#web-page)).

The validation evidence is in this build: the validation report [`docs/validation/ridgelog-v1.0.0.md`](../../docs/validation/ridgelog-v1.0.0.md), the web page's evidence index [`docs/validation/ridgelog/evidence/README.md`](../../docs/validation/ridgelog/evidence/README.md) (an ordered sequence per workflow, with the reference pages), and the layout comparison [`evidence/layout/README.md`](evidence/layout/README.md) (Ridgelog's pages measured beside the pages of AllTrails, NPS and Recreation.gov).

## Decisions from the approval note

The approval on #217 asked for four points to be settled. All four are in this build; A4's load is measured by the dataset demo.

| # | Point raised | Decision |
| --- | --- | --- |
| A1 | Where Arjun's own account is tested | **In a separate run bound to Arjun's account.** One App instance holds one Ridgelog account; no code assumes two Ridgelog accounts in one binding. `examples/task-data/` is Arjun's run: his binding, seed and policies. His seed holds Maya's Copper Lakes permit, on which he is alternate leader, so his account can read it. |
| A2 | `duplicate_party` was worded three ways | **One key: an account holds at most one active overnight permit per night, in any zone.** Active means an unexpired hold, or a confirmed, modified or affected permit. The party is the account's booking. This key refuses the Granite Basin plus Copper Lakes split in example 2. Day-use permits have no duplicate key. |
| A3 | Payload shapes for all five events | All five are defined in `schemas/events.schema.json` and shown [below](#incoming-events). `lottery.draw` carries a `results` list keyed by `account_id`. |
| A4 | The 2 MiB request limit had no source | `runtime/core/mcp.cjs` (line 90) rejects any MCP request line over 2 MiB with `Request too large`, and `runtime/web/server.cjs` (line 28) applies the same limit to Web Host bodies. The evaluation dataset loads in one `env.load_seed` request under that limit: `examples/dataset-demo.cjs` reports the request at 1,566,316 bytes ([Core load](#evaluation-dataset-2025-01-01-to-2026-12-31)). |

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
  - **An award response** the account made after the clock: until its `responded_at`, the application shows `awarded` with its deadline, the award `pending`, and no permit. Responding before then supersedes the later response (C1); a permit it created is removed (`later_responses_count`, `later_permits_count` in the diagnostics log).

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

## Evaluation dataset, 2025-01-01 to 2026-12-31

`data/evaluation/` is the evaluation data the proposal's work breakdown describes. The smoke fixtures above stay small. It holds two seeds over one shared catalog, because one App instance holds one account (A1):
- `seed.json`: Maya Raman's household (`ridgelog-maya`), 1,583,867 bytes and 2,244 records.
- `arjun/seed.json`: Arjun Raman's own account (`ridgelog-arjun`), for his separate run.

Each seed has its `binding.json`, `policies.json` (all 35 tools allowed), `clock.json` and `dataset.json`. The `dataset.json` records the sources, the record count and the seed's SHA-256.

- **Catalog.** Three areas (the fixture's wilderness, state park and county open space), 42 trails on 112 segments, 25 trailheads, 30 water sources and five overnight zones. There are 6 permit types, with 2,332 inventory rows covering the 2025 and 2026 seasons, only on in-season days (and rule days for timed entry). Quotas are constant per zone or slot. There are 22 lotteries, including a spring (preseason) lottery each year for Calder Peak's July and August Saturdays.
- **Alerts.** 151 alerts with 234 versions follow the seasons:
  - winter road closures, each with a latest opening date, updated and then lifted in spring;
  - snow advisories lifted at melt-out;
  - spring washouts and high water;
  - summer fire restrictions, and the 2025 Cedar Fire closure of the Ashby Basin;
  - autumn storm and windstorm closures;
  - coastal surf, pupping and elk alerts;
  - the open space's wet-weather and Red Flag closures.
- **Trip reports.** 1,402 reports by 120 invented members, plus the household, from a condition model: snowline by aspect and date, storms, rain and mud, downed trees and trail crews, springs running dry, mosquitoes and ticks, crowds. The model is calibrated so the fixture's hand-written reports hold.
  - Reports skip segments and trailheads closed that day. Some turn around at snow or a closure, and record where.
  - 264 were posted two weeks or more after the hike, many without saying so.
  - 695 pairs of reports on one segment disagree, within 14 days of each other and only on different days.
  - Of the 234 winter reports, 198 come from the state park and the open space.
  - **Voices.** Each member writes in one style throughout (`dev/dataset/voice.cjs`): terse, chatty, numbers-heavy, family, dog walker, trail runner, photographer, or section by section. Some also have a dog's or children's names, or write elevations as "9.8k". Reports run from two words to a paragraph of about a hundred.
  - **Details.** Sentences are built from recombining clauses. Each names something specific to the hike: the segment or junction, where the snow starts, the kind of mud or downed tree, water at a named source, the month's bugs, or the day's crowd.
  - **Start times.** 458 reports give a clock start time, 130 put it their own way ("early start", "started around 7 am"), and 814 give none.
  - **Posting times.** Times spread over the day: weekend mid-mornings and afternoons, weekday evenings, some lunch breaks, before work, and a few late nights.
- **Size against the proposal.** 1,402 trip reports, against the proposal's "about 1,500". Maya's seed is 1,583,867 bytes (1.58 MB), against its "about 1–1.5 MB". Arjun's seed is 1,513,755 bytes. Both stay under the 2 MiB load limit (see Loading it).
- **Household history.** Maya's household history from 2025-01-01 to the dataset clock is replayed through the App's own handlers and events in time order. Its fees, statuses, object versions and notices therefore follow the App's rules. It includes:
  - six saved lists and 16 planned hikes (12 past by the clock, one cancelled);
  - the household's own reports;
  - permits from both seasons: one cancelled with the per-person refund, and one made `affected` by the Cedar Fire and moved at no charge;
  - an abandoned hold, now expired;
  - seven lottery applications: one award accepted, one declined, one withdrawn, and the Ashby Basin summer award still pending at the clock;
  - 21 draw records and 148 notices.

  Arjun's account has a shorter history from September 2025, with his own lists, plans, a Copper Lakes permit, a Calder Peak award he accepted, and Maya's Granite Basin permit, on which he is alternate leader.
- **Clock.** The dataset clock is 2026-07-15 09:00 Pacific (`clock.json`). Household records end at it. Alert versions, lifts and trip reports continue to 2026-12-31 and appear as the run clock reaches them.
  - **Alerts after the clock** are stored records, not events, so they change no permit. None of them closes a zone or slot that has inventory in season.
- **Fixture records and example events.** The dataset contains every record of `fixtures/minimal.json` verbatim. Arjun's seed contains his task-data list, but not the two task-data records that come from example 1's event (Mill Creek version 2) and example 2's outcome (Maya's Copper Lakes permit). No record assumes an example event was applied: every event in `examples/scenario.json` and `examples/events.json` applies to both seeds at the clock.
- **Provenance.** Everything is synthetic: 20 dated records copied from the hand-written fixture, and the rest written by `dev/build-dataset.cjs` from hand-written outlines in `dev/dataset/` and a fixed-seed generator. The generator rebuilds byte-identical files.
- **Coverage.** Counted in America/Los_Angeles on each record's own date field (see `dev/coverage-report.cjs`): 614 distinct dates in all 24 months, 480 of them on or before the clock, and no stretch without a record longer than 3 days. Six winter road-closure versions issued in November and December 2024, and still in force on 2025-01-01, are listed as exclusions.
- **Text.** No two report texts are identical, even ignoring case and punctuation. No pair shares 80% or more of its word 5-grams; the highest overlap is 0.467.
  - **Repeated sentences.** No normalised sentence is in more than 11 of the 1,402 reports; the limit is 28 (2%). Normalising reads clock times as #T and other numbers as #.
  - **5-gram overlap.** 229 of 982,101 report pairs (0.0233%) share 20% or more of their word 5-grams.
  - **Posting hours.** Every hour from 07:00 to 22:59 has posts. The busiest hour, 21:00, holds 11.2%.
  - `npm run dataset:coverage` prints the ten most repeated sentences and the hour histogram.

**Checks.**
- **`tests/consistency.cjs`** checks that:
  - every segment joins two junctions and every trail connects end to end, with its distance the sum of its segments;
  - every report is posted on or after its hike day and is not on a segment or trailhead closed that day;
  - alert coverage points to existing records;
  - inventory never goes below zero, exists only in season and keeps one quota per zone or slot;
  - household records end at the clock;
  - affected permits are covered by their alert;
  - no record collides with an example event;
  - there are no identical or near-duplicate texts.
- **`tests/realism.cjs`** has its own calendar and rules, separate from the generator. The generator runs both modules before writing, and the business tests run them on the delivered files. Each realism rule also fires on a deliberately bad copy with one mutation. The rules:
  - **fixed clock time:** no clock minute takes more than 10% of a kind of record, and seconds vary;
  - **constant delay:** varied delays between hike and post, hold and confirm, plan and hike;
  - **posting hour:** few posts between midnight and 6 am, and most in the evening or on a day off;
  - **posted before the hike ended:** a same-day post comes after the hike could have ended;
  - **plan start time:** plausible start and turnaround times, with early starts for long hikes;
  - **day words:** "on Tuesday", "yesterday", "today" and "N weeks ago" match the dates;
  - **weekday and date:** every "Weekday, Month day" in a text names the right weekday;
  - **holiday words:** only near the holiday;
  - **season words:** wildflowers, fall color, whales, frost, mosquitoes, ticks, heat, green or golden hills, snowshoes, elk bugling and rattlesnakes only in their months;
  - **snow by elevation:** snow and ice only above a monthly floor;
  - **same-day contradiction:** reports on one segment and day never contradict each other;
  - **text and tags:** a text's claims match its tags;
  - **counters:** "third time this year" counts correctly;
  - **fees:** charges and refunds follow the permit type;
  - **quotas and caps:** one quota per zone or slot, and parties within their caps;
  - **names:** varied, unique names;
  - **real places:** no real parks or services named;
  - **winter areas:** winter reports come mostly from the coast and the hills;
  - **school days:** the teenager does not hike on school days;
  - **days off:** most hikes fall on days off;
  - **waking hours:** household records are made at waking hours;
  - **alert hours:** routine alerts are issued in working hours;
  - **daylight:** a stated start time leaves room to finish the hike by dusk;
  - **repeated sentences:** no normalised sentence is in more than 2% of reports;
  - **shared phrasing:** at most 0.05% of report pairs share 20% or more of their word 5-grams;
  - **posting spread:** every posting hour from 07:00 to 22:59 has reports, and none holds more than 15%.

  The last three apply to datasets of 200 reports or more.

**Loading it.**
- **Core load.** `examples/dataset-demo.cjs` loads Maya's seed through Infra in one `env.load_seed` call. The request is 1,566,316 bytes, under the 2 MiB MCP line limit of `runtime/core/mcp.cjs` line 90.
- **Three clocks.** The demo queries the seed early in 2025, at the dataset clock and at the end of 2026, through every read tool. It checks that nothing dated after the clock is visible and that advancing the clock changes no record.
- **C3 over MCP.** The demo's last stage runs fresh runs at an earlier clock whose seeds differ only in one later household permit (and, in a second pair, one later lottery application). The same Agent calls get identical `tools/call` results and end with identical stored data. Only the diagnostics log differs, counting the superseded record (`later_permits_count`, `later_applications_count`).
- **For Task authors.** A full-dataset load at an earlier clock is meant for reading. Records made after that clock stay invisible and are superseded if the Agent collides with them (C1). Their current state (not rewound) is the state as of the dataset clock. A Task that needs a different household history should supply its own seed.

## Web page

`gui/` is Ridgelog's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and forwards only the Agent tools the run's policy allows; the page holds no data of its own and never calls Infra. Start it with the evaluation dataset, from the repository root:

```sh
node apps/ridgelog/examples/web.cjs                     # Maya Raman's household; prints an access link
node apps/ridgelog/examples/web.cjs --account arjun     # Arjun Raman's own account, a separate run (A1)
```

Options:
- `--account maya|arjun` (default `maya`): which seed in `data/evaluation/` the run holds.
- `--run` (default `web-demo`).
- `--state-dir`.
- `--profile sandbox|scenario`.
- `--clock` (default: the dataset clock, 2026-07-15 09:00 Pacific).
- `--port`.

The dataset is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state.

Each page follows the product a hiker would use for that job (the same information in the same places), under Ridgelog's own name, mark and colours:

- **The header** is one 64 px row, as on AllTrails: the name, search, the sections, the account and Refresh. The sections are drawn from the page's own list, so a page that fails to load keeps them. The status line floats at the bottom left of the window, so a write's outcome or refusal stays in sight wherever the page is scrolled; the idle "Up to date." fades after a moment.
- **Loading.** A section's link is highlighted as soon as it is clicked, the status line says "Loading…" and a bar runs under the header while Ridgelog is read. Moving to another page replaces the old one with a loading state at once; another tab or month of the same page dims it if the read takes more than a moment. A page that cannot be read shows the reason and **Retry** under the navigation; a page re-read in place keeps what it showed, and the status line shows the failure rather than "Up to date.". An unknown address shows Not found.
- **Reads.** A page reads only the places it names: a trail page reads its trail, and for an alert that names a segment of another trail, one trail that carries it (`trails.search` by segment, then `trails.get`); trailhead and zone names come from one `areas.get`. The same read is sent once per page. On the evaluation dataset at its clock, the Larkspur Lakes Loop's trail page and its tabs cost 10 or 11 Agent calls (29 to 31 before), Current Conditions for Larkspur Wilderness 15 (26), Planned hikes 14, one `trails.get` per trail its hikes use (40), and a plan being edited 5 (27); every other page 3 to 7 (a day-use permit's page reads its area once more, for the names of the trails in its band of pictures). The browser test bounds each page by what it names.
- **Pictures.** Where the reference pages show photos, Ridgelog shows real photographs from Wikimedia Commons (below), under their own open licences and credited on a Picture credits page (`#/credits`, linked under every page). Ridgelog's trails, areas and camps are invented, so each photograph only stands in for the kind of place its record describes, and its alt text says so ("Photograph standing in for …"). A trail's photograph is on its Explore card, its list rows and its page; Recreation.gov's band of three photos is a band of three photographs standing in for the permit's zones or trails and its area; NPS's view of the park is a photograph for the area. People (trip-report authors and the account holder) are shown by initials, never a picture. The elevation profile, the route sketch and the alert map are charts drawn from the records on a `<canvas>`, not pictures.
- **Explore and the trail page (W1),** as on AllTrails, in its 1120 px content column:
  - Explore: a card for each trail, with its picture, area, difficulty, length, gain and route type;
  - a breadcrumb, the trail name, and an alerts chip that opens an Alerts dialog;
  - the rating, difficulty and agency;
  - tabs: Overview, Conditions, Reports and Permits, with Save, Plan a hike and Write a report beside them. A tab other than Overview opens at the tab bar, as AllTrails' tabs jump to their section;
  - under the tabs, where AllTrails shows photos and a map: two photographs standing in for the trail (a landscape and a second, different one) and a route sketch (not to scale) laid out from the segments' junctions and lengths, with alert-covered segments dashed in the alert's colour. The route sketch is drawn on the page because it marks today's alerts. The elevation profile is a chart drawn from the trail's junction elevations, in the Elevation section;
  - Overview: a stats row (length, gain, high point, route type) and the description, with **Along the trail** beside them (the trailheads, water sources and high point, by mile), then full-width sections: the elevation profile, the segments in order (junctions, miles, gain and loss, aspect), **Getting there** (trailheads: access road, parking, road open) and the permit rule;
  - closed areas and trails are marked and stay readable.
- **Current Conditions (W2),** as on a park's conditions page:
  - a band under the header with the area's name and agency and its sections (Current conditions, Trails, Permits, Lottery), as a park's band on NPS;
  - **Alert locations:** the trails the alerts cover, each with the number of alerts that cover one of its segments, and a schematic map beside them: the segments of those trails, and of a trail from each covered trailhead, laid out from their junctions and lengths (not to scale), covered segments dashed in the alert's colour, detour routes dotted and covered trailheads ringed;
  - alerts grouped by type: closures, detours, fire restrictions, roads and advisories;
  - each alert shows "Version N · Issued …", its window, what it covers (segments, trailheads, zones by name) and the detour with its added distance;
  - "Earlier versions" expands the versions before it (`include_earlier_versions`);
  - under the alerts, a view of the area, where a park's page shows a view of the park.
- **Conditions and Reports tabs (W2),** as AllTrails's Conditions and Reviews:
  - Conditions: the trail's current alerts, then three cards across, as AllTrails' Conditions section: each segment's latest report's tags with its hike and posting dates, the water sources with their reliability, and the trailhead roads;
  - Reports: a rating summary, filters (segment, hiked from and to, condition, mine, sort) and each report with its author, stars, **Hiked** and **Posted** dates side by side, the text, segment chips and "Conditions:";
  - **Write a report** creates one; Edit and Delete appear only on the household's own reports.
- **Lists and planned hikes (W3):**
  - Save on a trail page opens a list chooser (or creates a list), and the bookmark fills once the trail is on a list;
  - Lists: create, reorder, rename, remove and delete. A list needs a name: an empty or blank name sends nothing, and the page says "Give the list a name first." beside the box and on the status line;
  - **Plan a hike:** date, start and turnaround times, who is coming, and a route built segment by segment from any trail in the area, with "Add the way back";
  - a plan over a closed segment saves with a banner naming the alert and its version.
- **Permits and the lottery (W4),** as on Recreation.gov:
  - a band of three photographs under the header: an overnight permit's zones with the area between them, or a day-use permit's trail, the area and a second picture for the trail. The Lottery page shows the band of its first lottery's permit;
  - a permit page with Overview, Need to Know and Fees & Cancellations;
  - an **Available Permits** panel: zone or entry hour, a group stepper with its cap, and a month calendar marked Available, Unavailable or Lottery from `permits.search`;
  - **Book Now** holds for 15 minutes; the reservation page shows the hold's own times, the leader and up to two alternate leaders, and the fee preview from `permits.preview`; Confirm charges once;
  - **My permits:** status badges; Modify and Cancel each preview the charge or refund before confirming;
  - an "Affected by an alert" banner names the alert by its headline, type and version and offers the free change;
  - **Lottery:** Important Dates, terms, Apply, Withdraw, and Accept or Decline an award;
  - **Notices:** a list. Ridgelog's notice texts name records by ID and write dates and times as stored; the page shows them without IDs, with dates as dates and times in the account time zone (for example "your application was unsuccessful", "Accept it by Jul 17, 2026, 11:59 PM PDT").
- **Times:** every time on the page is shown in the account's time zone, America/Los_Angeles as declared in `data/evaluation/dataset.json` (and by every area), whatever offset the record carries and whatever zone the browser uses: `Jul 14, 2026, 6:55 PM PDT`. Ridgelog's account read carries no time zone of its own. Entry hours and planned start and turnaround times carry the zone's abbreviation on their date (`Fri, Jul 17, 2026, 4:00 AM PDT`); a permit type's hour table and cancellation deadline carry the one in force across its season. Dates such as `hiked_on` and `entry_date` stay calendar dates.
- **Names, not IDs:** no trail, segment, alert, permit, application, account or person ID appears in the page's text, labels or inputs; refusals keep Ridgelog's detail out of the page. Trip-report authors and the account holder are shown by their initials, not by a picture.
- **Writes** send the version read for the current page and a request ID:
  - a change made elsewhere (by the assistant, an agency alert or time passing) shows on the open page within a few seconds: while idle, the page asks Ridgelog every 3 s (and when the window regains focus) whether the run changed, and redraws in place, keeping the scroll position, the focused control and open disclosures. It waits while a form field has focus or has been changed, a dialog is open, or a write or load runs. A failed check keeps the page and the status line says so, not "Up to date.". A write that races a change is reported as a conflict, not overwritten; **Refresh** reloads;
  - after a lost response, a retry resends the same request, so it is applied once;
  - a read that Ridgelog does not answer in time, or answers busy, is sent twice more (after 0.4 s and 1.2 s) before the page reports it;
  - Remove, Delete, Cancel, Decline and Withdraw ask for confirmation, with a Cancel button.
- **Refusals** are shown in plain words in the form that caused them, which is brought into view: `sold_out`, `group_too_large`, `duplicate_party`, `hold_expired`, `zone_closed`, `outside_change_window`, `application_closed`, `already_applied`, `award_lapsed`, `forbidden`, `invalid_date`, `invalid_route`, `not_found` and `stale_version`. For `duplicate_party` the page reads the permit Ridgelog names as the one in the way and says which it is ("Your household already has a permit for that night: Copper Lakes, Fri, Jul 17, 2026, 1 night (Larkspur Wilderness overnight permit, confirmed). Only one active permit per night is allowed, so Granite Basin can't be booked for it."). A change previewed onto such a night says the same: `permits.preview` gives only the code, so the page finds the household's overnight permit that holds one of the nights, the one Ridgelog's refusal of the change names. When the Host reports that Ridgelog timed out or is busy, the page says so in those words.
- **Read-only runs:** a policy that allows only reads hides every write control and shows a note; the Host refuses write tools. The dataset's own policies allow all 35 tools in both profiles, so the browser test sets a read-only `scenario` policy through Infra.

**How the page handles some cases.**
- **No clock on the page.** No tool returns the run's virtual time, so the page shows each record's own times, such as "held until 9:15 AM PDT". The availability calendar opens on the month of the newest trail report in the area (or anywhere, if the area has none yet), and treats days before that report's date as past.
- **The server decides.** A hold, or an award without a recorded response, stays actionable after its time has run out, and the page says that it has. Ridgelog's refusal (`hold_expired`, `award_lapsed`) is then shown. Moving the run's clock changes its version; a page left open redraws within a few seconds, and a write sent before it does is reported as a conflict.
- **Direct links.** Buttons that would change another member's report, or another account's permit, are hidden. A direct link to the edit or cancel form still opens it, and Ridgelog's `forbidden` is shown in the form.
- **Who can lead.** Ridgelog accepts any person in the run's binding as a leader, but no tool lists them. The booking and lottery forms offer the household, plus the people already named on the account's permits and applications; on the evaluation dataset Arjun Raman is one, from earlier permits. On the smoke fixture (`fixtures/minimal.json`) no record names him yet, so there the page cannot choose him: example 2's alternate leader is named through MCP (`ridgelog.permits.confirm` with `alternate_leader_person_ids`), not in the page form.

Browser acceptance (needs the repository's pinned Playwright: `npm ci` and `npx playwright install chromium` at the repository root):

```sh
node apps/ridgelog/tests/browser.cjs [--out DIR]        # default .artifacts/ridgelog-web/: report.json and screenshots
node apps/ridgelog/tests/browser.cjs --channel chrome   # the same in installed Google Chrome
```

It drives the real controls in Chromium (or Google Chrome with `--channel chrome`; `report.json` names the browser) and checks every outcome through a separate Agent MCP client on the same run. Agency updates and time passing go through a separate Infra MCP client: the Hollis Falls closure, example 1's Mill Creek version 2, the lottery draw, and a hold running out. The sequences:

- **W1–W4:** the core workflows, including examples 2 and 3 and the lottery.
- **The other changes, each once:** reorder, rename, remove and delete on lists; edit and delete an own report; edit a plan; release a hold; cancel a permit; withdraw an application; decline an award.
- **Arjun's separate run:** Maya's permit is read-only, and his Cancel is refused.
- **States:** a stale write (with the page's re-read held back), a lost response, not found (a record, an unknown address, and an address with no record ID), and empty lists and plans (an early-clock run).
- **Changes made elsewhere:** an MCP rename shows on the open Lists page with no click, keeping the scroll position and focus; an agency alert shows on the open permit page with no click (W4-CHANGE); a failed re-read keeps the page and says so; a read that times out once is sent again.
- **Reads and loading:** the Agent calls each page sends (the re-read set aside), against a bound counted from what the page names, with none sent twice; a list with no name; a page loading with every call held back (the section highlighted at once, the old page gone, "Loading…"), a fresh load whose reads all fail (navigation kept, Retry), and a failed re-read that keeps the page.
- **Pictures:** every page that shows pictures (Explore, the trail page, Lists, Current Conditions, the permit pages and Lottery) shows JPEG photographs that load, with alt text that says they stand in for the record, and no two trails share a file; the Reports tab shows initials, no file; and the Picture credits page lists every photograph with its Commons page, author and licence, its external links opening in a new tab with `rel=noopener`.
- **Read-only policy, small screen and popups:** a read-only run, a 390×844 pass, and every kind of dialog (Alerts, Save to a list, a confirmation) opened at 1360×900 and 390×844 and checked to lie inside the window.
- **Every step** is scanned for times outside the account zone, Ridgelog IDs, "null", "undefined", "NaN" or "[object Object]" where a value belongs, an empty slot between separators ("· ·", ": ,", "()"), and controls, headings or pictures with nothing to name them.

### Pictures

`gui/public/img/` holds Ridgelog's photographs: real photographs from Wikimedia Commons, resized, with their source and licence recorded. They are not photographs of any real trail: Ridgelog's trails, areas and camps are invented, so each picture stands in for the kind of place a record describes (an alpine lake, a coastal headland, an oak hill), and the page's alt text says so. `dev/collect-pictures.cjs` collects them for every trail, area and overnight zone in the delivered seeds, and `dev/check-pictures.cjs` checks them.

- **What is in the folder:** 92 JPEG files, 10,271,597 bytes in all, plus `index.json` and `credits.json`: 42 trail pictures (`trail/`), 42 second pictures for the same trails (`view/`) and 8 area and overnight zone pictures (`place/`), all 800×400. People have no file: the page shows initials. The elevation profile, route sketch and alert map are charts drawn on a canvas, not files.
- **Where they come from:** `dev/pictures/queries.cjs` lists, for each trail, area and zone, Commons search phrases from narrow ("waterfall forest") to wide (named regions such as Point Reyes or Desolation Wilderness). The first unused picture that passes the checks is taken, so no two files share a Commons picture, and a byte-for-byte duplicate check backs this up.
- **What is accepted:** CC0, public domain, CC BY and CC BY-SA only, at least 640×360, with a named author unless the file is CC0 or public domain (92 files: 10 public domain, 5 CC0, 3 CC BY 3.0, 3 CC BY 2.0, 5 CC BY 4.0, 18 CC BY-SA 2.0, 13 CC BY-SA 3.0, 1 CC BY-SA 3.0 US, 34 CC BY-SA 4.0). No NC, ND or GFDL files, and no titles, descriptions or categories that point at logos, portraits, people, maps, drawings, buildings or documents.
- **Screening, and what can remain:** a Haar-cascade face detector (OpenCV 4.11) was run over every file after each collection round, and every file it flagged was rejected and replaced. I looked at contact sheets of all 92 files and rejected, by eye, files showing people, buildings, streets, a cemetery, paintings, a map, a page of text or plainly off-topic subjects. The 81 rejected Commons titles (16 of them flagged by the detector) are kept with their reason in `dev/pictures/rejected.json`, and the collector never assigns them. The screening is by keyword, detector and eye, so it does not guarantee that nothing is left: a small figure in a background, a sign, or a maker's or place name on a building or object can remain. Some pictures are of a different region than their record's area (Commons has few free photographs of a given trail kind), for example a canyon or a fjord.
- **Credits:** `credits.json` gives each file's Commons title and page, author, licence, licence URL (where Commons gives one) and collection date. The **Picture credits** page (`#/credits`, linked under every page) lists them, with the licence as a link and a note that CC BY-SA files must be shared alike if reused. `LICENSE` says the photographs keep their own licences while the App's code is MIT.
- **Check:** `node dev/check-pictures.cjs` confirms a JPEG for every trail (twice), area and zone, each credited with a Commons page, an author and an allowed licence, with no Commons picture used twice, no file without a record and each file under 400 KB.

## Commands

From this directory:

```bash
npm test                          # business tests (App-only harness that mirrors Core)
npm run example                   # apply examples/scenario.json and print the result
npm run walkthrough               # real-MCP evidence report: the three example requests, Arjun's run and T12 (needs the public runtime)
npm run dataset:demo              # real-MCP load and query of the evaluation dataset, then C3 over MCP (JSON on stdout)
npm run dataset:coverage          # coverage report for data/evaluation/seed.json (add -- --json, or -- --account arjun)
node examples/web.cjs             # the business web page with the evaluation dataset (add --account arjun for Arjun's run)
node dev/build-contracts.cjs      # regenerate tools.json, schemas, policies and the contribution declaration
node dev/build-fixtures.cjs       # regenerate the smoke fixtures and task data
node dev/build-dataset.cjs        # regenerate data/evaluation/ (byte-identical on rerun; runs the consistency and realism checks first)
node dev/collect-pictures.cjs     # collect the page's photographs from Wikimedia Commons into gui/public/img (needs network and macOS `sips`; set PICTURE_CACHE to keep downloads outside the repository)
node dev/check-pictures.cjs       # check the pictures: a JPEG per trail, area and zone, each credited with an allowed licence, none twice
```

From the checkout root:

```bash
npm run app:verify -- --app apps/ridgelog
node apps/ridgelog/tests/browser.cjs --out DIR     # browser acceptance (needs Playwright: npm ci, npx playwright install chromium; add --channel chrome for Google Chrome)
```

## Package map

| Path | Holds |
| --- | --- |
| `app.json`, `package.json`, `service.cjs`, `plugin.cjs`, `LICENSE` | Manifest, scripts, the launcher and the hook exports |
| `tools.json`, `schemas/` | The 35 Agent tools, the seed, state and event schemas (generated by `dev/build-contracts.cjs`), and the shared dataset and catalog contracts |
| `src/` | Seed validation (`model.cjs`), the clock cut and read shapes (`catalog.cjs`), tool handlers (`operations.cjs`, `plans.cjs`, `permits.cjs`, `lottery.cjs`, `notices.cjs`), events (`events.cjs`) and activity rows |
| `fixtures/`, `examples/task-data/` | Smoke fixtures for Maya's household and Arjun's separate run |
| `gui/` | The business web page: `index.html`, the controller `src/app.js`, the page's icon `favicon.svg`, its photographs `public/img/` (collected, with `credits.json`) and the compatible reviewer renderer `src/view.js` |
| `examples/` | The approved event and one of each other event, the App-only example, the real-MCP walkthrough, the dataset demo and the web page launcher (`web.cjs`) |
| `data/evaluation/` | The evaluation dataset for Maya's household and, under `arjun/`, for Arjun's account |
| `dev/` | Generators for the contracts, the fixtures, the dataset (with its outlines, condition model and report voices in `dev/dataset/`) the coverage report, and the photograph collector and checker (`collect-pictures.cjs`, `check-pictures.cjs`, with their search phrases and rejected titles in `dev/pictures/`) |
| `tests/` | Business tests, the App-only harness, the schema validator, the dataset's consistency and realism checks, and the browser acceptance test (`browser.cjs`) |
| `contribution/` | Contribution declaration, the web page declaration (`gui.json`), dataset provenance and the asset catalog (no runtime assets; its `ridgelog.pictures` extension names the page's picture folder, collector, checker and credits) |

## Limitations

- No photos, maps, GPS tracks, forecasts or navigation in the App's data; distances, elevations and condition tags are numbers and text (`capabilities.resources: false`). The web page's photographs are Commons photographs that only stand in for the kind of place a record describes (see [Pictures](#pictures)); the elevation profile, the route sketch and the Current Conditions map are charts the page draws from the records. None is to scale or for navigation.
- The page's leader and alternate-leader choices are the household and people named on the account's earlier permits and applications, because no tool lists the run's binding. A person in the binding with no such history (Arjun Raman on the smoke fixture) can be named through MCP but not chosen in the page form.
- One Ridgelog account per App instance; an alternate leader's own account is tested in a separate run (A1), whose seed carries the permits it can see. Changes in one instance do not reach another.
- No payments or external bookings; every record is synthetic. The web page is a local, single-account page for the loopback Web Host, with no sign-in, real maps, photos or reviewer console. Its calendar opens on the month of the newest trail report, because the page cannot read the run's clock.
- Search matches the start of words, case- and accent-insensitive, with no ranking or stemming.
