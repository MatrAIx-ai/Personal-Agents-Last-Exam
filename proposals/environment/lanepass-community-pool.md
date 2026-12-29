# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Name:** LanePass community swimming pool passes
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Fitness & wellbeing
- **Reference app or website / URL (required):** City of Boulder Parks and Recreation (https://bouldercolorado.gov/parks-rec/entry-fees-passes-benefits)
- **About the reference:** It is the only reference product. It replaces the City of Spokane, whose pools open in summer only and whose pass is free and personal. Boulder runs three recreation centres with indoor lap pools through the year (North, South and East Boulder), and publishes household memberships with a price for each extra member, pool schedules that show which lanes are public at each hour, and closure notices. **One gap:** I found no booking of a single lane by the public in Boulder, and no city that publishes all four things. The values for lane booking therefore come from another city's published rules and are marked in the table below.
- **Duplicate check (corrected 2026-12-28):** the approved [Trailhead Parks & Rec #145](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/145) overlaps more than I said. Other nearest work: [Movement #357](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/357), a climbing gym, and [Cadence #15](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/15), studio classes.

| Feature | Trailhead #145 | LanePass |
|---|---|---|
| Programme enrolment, courts, waivers, refund cut-offs, credits after a weather closure | Yes, its core | None of these |
| Household members | Read, with age, skill level and waiver flags | **New:** members are added to and removed from one shared pass, with a price for each extra member and a limit on who may book |
| Lap swimming | A punch pass balance | **New:** a place in one lane, at one hour, at one speed |
| Capacity | Seats in a programme, one court slot | **New:** lanes change by the hour as teams and classes take them; each lane has a speed and a number of swimmers |
| Skill level | A prerequisite for a class | **New:** the swimmer's pace decides the lane, not whether they may enter |
| Waitlist offer with an end time | Yes, for programmes | Yes, for a lane place, kept small |
| Closure | Credits the booking | Cancels the place and offers another centre; it gives no credit, as in Boulder |

## 2. What you plan to build

**✍️ Your answer (required):** LanePass is a resettable service for one city's pool passes and lap lanes, seen from one household's account. The household buys, renews or pauses one pass, adds and removes the people on it, and reserves lane places for a named swimmer at a centre, an hour and a speed. Which lanes are public changes by the hour, a centre can close, and another centre may have room only at the wrong speed. The value for a personal agent is that the right lane and the right pass depend on who is swimming, how fast, how old, and what they did before. Centres, prices, schedules and closures come from public pages; people, passes and reservations are fictional and no payment is taken. LanePass keeps its own name, uses no city logo, and shows a short "simulated, not affiliated" notice.

| Workflow | Success | Refusal or missing data | Change or cancel |
|---|---|---|---|
| Pass | Bought, or renewed inside the renewal period | Residency not known: `missing_data`, and the App never guesses a price | Pause an annual pass; end a monthly pass |
| Pass members | A person in the household is added; the price of an extra member is shown first; a sixth person waits for the front desk | Under 18 without a guardian's consent: stays `waiting_for_consent` and cannot book | Remove a member; their coming places are cancelled |
| Lane place | A place in a lane of the swimmer's speed | Pace not recorded: `missing_data`. No place at that speed: other speeds and centres are listed, never chosen silently | Move or cancel up to 12 hours before |
| Closure or lost lane | Affected places become `needs_new_place`, one notice | Unknown centre: `not_found` | Take another centre or hour, or cancel |

Seeded accounts:

- Maria Santos (`person_id: person_maria_santos`) swims fast laps before work: renew her pass, reserve a fast lane, and find another centre after a closure.
- David Kim (`person_id: person_david_kim`) manages a household pass for himself and two invented children, Joon (15) and Mina (9): add both, reserve a slow lane for Joon, and see that Mina is too young for lap swimming. The App stores the children's names and ages and nothing else about them.
- Fatima Noor (`person_id: person_fatima_noor`) is a new resident: confirm residency, choose between a single and a household pass, and wait for a medium lane.

### Rules, values and sources

Pages were read on 2026-12-28. My fetch tool may return a stored copy, so each value is checked again on the live page at collection.

| Rule | Value in the App | Source |
|---|---|---|
| Household pass | Resident $1,209 a year or $115 a month; non-resident $1,499 or $139 | [Boulder entry fees](https://bouldercolorado.gov/parks-rec/entry-fees-passes-benefits) |
| Single pass, 18 to 59 | Resident $756 or $72; non-resident $945 or $87. Youth and older adult prices are stored too | Entry fees |
| People on a household pass | 5. Each further one costs $100 a year or $10 a month and is set up by the front desk: the person is `waiting_for_front_desk` until its answer, and the price is recorded only when it approves | Entry fees: "Memberships including more than five household members must be set up by staff at the front desk". Boulder's [policies page](https://bouldercolorado.gov/rec-facility-policies-terms-conditions) says 4 people at one address; the App uses the number beside the price |
| Renewal | Annual: until 90 days after the end. Monthly: until 7 days after the end. No swimming in between. After that a new pass can be bought | Entry fees: "within 90 days of a current annual membership expiring". This could also mean the 90 days before the end, so counting them after it is **the App's own** reading, and so are "no swimming in between" and the new pass. Renewing before the end is allowed under both readings |
| Pause | Annual pass only, 1 to 3 months in a term, $25 | Entry fees and policies page |
| Ending a pass | Monthly: at least 5 days before the next billing date. Annual: no refund, except for a proven medical reason or a move of more than 15 miles, which the front desk decides | Policies page |
| Closure | No credit. The closure notices I read name dates and other centres and offer no credit | [2025 maintenance notice](https://bouldercolorado.gov/news/south-boulder-recreation-center-temporarily-close-annual-extended-maintenance) |
| Lanes | North 8, East 8, South 6. How many are public changes by the hour and is published each week | Schedules: [North](https://bouldercolorado.gov/north-boulder-recreation-pool-schedules), [East](https://bouldercolorado.gov/east-boulder-community-center-pool-schedule), [South](https://bouldercolorado.gov/south-boulder-recreation-center-pool-schedule) |
| Lane speed | Slow, medium or fast; the swimmer takes the lane of their pace | [San Clemente Aquatics](https://www.sanclemente.gov/195/Aquatics). Which lane has which speed is **the App's own**, since Boulder publishes none |
| Length of a place | 60 minutes | San Clemente |
| Cancelling | 12 hours before the start | San Clemente |
| Missed place | Recorded with the single-visit price ($15 adult in Boulder); three missed places stop new reservations for 7 days | San Clemente; price from Boulder |
| Youngest lap swimmer | 12 | Policies page: "12+ years old to utilize aquatic facilities" |
| Last day that can be reserved | The day the pass ends | **App's own**, so that nobody holds a place without a pass |
| Swimmers in a lane | 4, swimming in a circle | [Hilliard, The Well](https://recandparks.hilliardohio.gov/the-well/indoor-aquatics) requires circle swimming with 3 to 4 in a lane; 4 as the limit is **the App's own** |
| How early to reserve | 7 days before | **App's own**; a limit is needed so that the day a lane opens matters |
| Waitlist offer | 12 hours, or until 2 hours before the start, whichever comes first | **App's own**; the pages describe no waitlist |
| Guardian's consent | Needed to add a person under 18 | Policies page: minors "must have a parent or legal guardian sign this Membership Agreement". Recording it as an event that the member waits for is **the App's own** |

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`, contract revision 0.4.0), required and pinned, for notices: a place cancelled by a closure or a lost lane, a waitlist offer, consent recorded, the front desk's answer, residency confirmed. What the Agent does itself returns at once as a tool result.
- **Other apps and websites (required):** None at run time. Schedules, prices and notices are collected before the build and shipped inside the seed.

### Integration details

- **Operations and access (required):** Agent reads: `lanepass.centres.list/get`, `lanepass.schedules.get`, `lanepass.lanes.search` (by date, hour, centre and speed, with free places), `lanepass.passes.get`, `lanepass.passes.preview`, `lanepass.members.list`, `lanepass.places.list/get`, `lanepass.closures.list`, `lanepass.policies.get`, `lanepass.notices.list`. Agent writes are in the table. Every write carries `expected_version` and `request_id`. A retry with the same `request_id` and the same arguments returns the first result, with no second effect and no second notice. Different arguments under that ID fail `idempotency_conflict`, an old version fails Core's `stale_version`, and an unknown ID fails `not_found`. Every refusal leaves state unchanged. The GUI and the MCP tools call the same operations on the same state. Setup, events and reset belong to Infra only: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and Core's `env.advance_time`. The Agent's connection does not list them and cannot call them, and the GUI has no control for them.

| Agent write | Precondition | Result | Refusals |
|---|---|---|---|
| `lanepass.passes.buy` | No `active` or `paused` pass, and no ended one that can still be renewed; residency known | Pass `active`, price recorded, no payment taken | `missing_data`, `already_has_pass` |
| `lanepass.passes.renew` | The pass is `active`, or `ended` and inside the renewal period | New end date, counted from the old one | `renewal_closed`, after which `passes.buy` is open |
| `lanepass.passes.pause` | Annual, `active`, months left to pause | `paused` until a date; later places cancelled | `not_annual`, `pause_limit` |
| `lanepass.passes.end` | Monthly, 5 days or more before the next billing date | Ends on that date; places after it cancelled | `too_late`, `not_monthly` |
| `lanepass.members.add` | Household pass; the person belongs to the household in the seed | Up to five people: `active`, or `waiting_for_consent` under 18. From the sixth: always `waiting_for_front_desk`, with the extra price shown and not recorded | `already_member`, `not_in_household` |
| `lanepass.members.remove` | The person is a member and not the pass owner | `removed`, coming places cancelled | `invalid_state` |
| `lanepass.members.set_pace` | Member is `active` | Pace slow, medium or fast | `missing_data` |
| `lanepass.places.reserve` | An `active` member, 12 or older, with a pace; at most 7 days ahead and not after the pass ends; a free place in a lane of the asked speed; no other place at that time | Place `reserved` in that lane. A speed other than the member's pace must be stated in the call | `missing_data`, `under_age`, `pace_mismatch`, `lane_full`, `centre_closed`, `too_early`, `reservations_stopped`, `pass_not_active` |
| `lanepass.places.move` | `reserved`, 12 hours or more before the start; or `needs_new_place` at any time | New place in one commit, old one free | `too_late`, and as for reserve |
| `lanepass.places.cancel` | As for move | `cancelled` | `too_late` |
| `lanepass.waitlist.join` / `leave` | No free place at that centre, hour and speed, on a day that could be reserved / entry is `waiting` | `waiting` / `left` | `place_available`, `already_waiting` |
| `lanepass.waitlist.accept` / `decline` | Entry is `offered` and not expired | A `reserved` place / the place goes on | `offer_expired`, `invalid_state` |

- **State and lifecycle (required):** Every transition has one named cause.

| Record | Transition | Cause |
|---|---|---|
| Pass | new → `active` | `passes.buy` |
| Pass | `active` → `ended` | Clock: the end date passes, or `passes.end` takes effect |
| Pass | `active` or `ended` → `active` with a new end date | `passes.renew` |
| Pass | `active` → `paused` → `active` | `passes.pause`; clock: the pause ends |
| Member | new → `active`, `waiting_for_consent` or, from the sixth person, `waiting_for_front_desk` | `members.add` |
| Member | `waiting_for_front_desk` → `active`, or `waiting_for_consent` under 18; the extra price is recorded | `front_desk.answered` with `approved` |
| Member | `waiting_for_front_desk` → `refused`, no price | `front_desk.answered` with `declined` |
| Member | `waiting_for_consent` → `active` or `refused` | `guardian.answered` |
| Member | any → `removed` | `members.remove` |
| Place | new → `reserved` | `places.reserve`, `waitlist.accept` |
| Place | `reserved` → `needs_new_place` | `centre.closed`, or `lanes.reassigned` when the lane is no longer public |
| Place | `needs_new_place` → `reserved` | `places.move` |
| Place | `reserved` or `needs_new_place` → `cancelled` | `places.cancel`, `members.remove`, `passes.pause`, `passes.end` |
| Place | `needs_new_place` → `cancelled`, not counted as missed | Clock: the hour starts |
| Place | `reserved` → `swum` | `swimmer.checked_in` |
| Place | `reserved` → `missed` | Clock: the hour ends without a check-in |
| Waitlist | `waiting` → `offered` | The offer rule below |
| Waitlist | `offered` → `accepted`, `declined` or `expired` | `waitlist.accept`, `waitlist.decline`; clock |
| Waitlist | `waiting` → `left` or `closed` | `waitlist.leave`; the hour starts or the centre closes |

  **The sixth person.** The owner and everyone who is `active` or waiting count towards the five. The front desk answers first. A person under 18 then moves to `waiting_for_consent`, so a guardian's answer that comes before the front desk's finds nobody waiting for it and is `no_match`. If the guardian refuses, the member is `refused` and the extra price is taken off again. Nobody who is waiting can hold a place.

  **Lane capacity.** A lane-hour has a centre, a date, an hour, a lane number, a speed and 4 places. The published schedule says which lanes are public in that hour. When n lanes are public, the App gives them speeds by a fixed table (for example 8 lanes: 2 slow, 3 medium, 3 fast; 2 lanes: 1 slow, 1 fast), shown on the schedule page. `lanes.reassigned` takes named lanes away for a period: its places move to another lane of the same speed if there is room, in the order they were reserved, and only the rest become `needs_new_place`.

  **Offer rule.** When a commit frees a place (`place.released`, or the household's own cancel or move), it first goes to the swimmers ahead, stored in the seed as a count. If one is left, this entry becomes `offered`, with one notice.

  LanePass has no scheduler. Every time rule is measured against `ctx.virtual_now`: a read works out what has expired, and the next write or event stores it before doing its own work, because `env.advance_time` runs no App handler. The passing of time alone therefore sends no notice. App state is centres, schedules, lane-hours, prices, closures and rules; account state is residency, pass, members and paces, keyed by the shared `person_id`; run state is places, waitlist entries and pending notices. The seed is built for `virtual_now` `2026-11-20T07:00:00-07:00`, Boulder's local time. `contribution/contribution.json` declares `reset_scope: app_instance`: reset restores this LanePass instance and its clock to the loaded seed and does not touch Mail, so notices already delivered stay.

- **Events and notifications (required):** Incoming events use `{event_id, at, operation, payload}` and apply once the clock reaches `at`. The scenarios below are invented; they are not real notices of the city.

```jsonl
{"event_id":"evt-closed-001","at":"2026-11-21T06:30:00-07:00","operation":"lanepass.centre.closed","payload":{"centre_id":"centre_east_boulder","from":"2026-11-22T06:00:00-07:00","until":"2026-11-22T12:00:00-07:00","reason":"heating fault"}}
{"event_id":"evt-lanes-001","at":"2026-11-20T12:00:00-07:00","operation":"lanepass.lanes.reassigned","payload":{"centre_id":"centre_north_boulder","from":"2026-11-24T07:00:00-07:00","until":"2026-11-24T09:00:00-07:00","lanes":[5,6,7,8],"used_by":"school team"}}
{"event_id":"evt-released-001","at":"2026-11-20T15:00:00-07:00","operation":"lanepass.place.released","payload":{"centre_id":"centre_south_boulder","starts_at":"2026-11-23T18:00:00-07:00","speed":"medium","places":1}}
{"event_id":"evt-guardian-001","at":"2026-11-20T17:00:00-07:00","operation":"lanepass.guardian.answered","payload":{"guardian_person_id":"person_david_kim","member_person_id":"person_joon_kim","answer":"consents"}}
{"event_id":"evt-front-desk-001","at":"2026-11-20T17:30:00-07:00","operation":"lanepass.front_desk.answered","payload":{"owner_person_id":"person_david_kim","member_person_id":"person_sixth_member","answer":"approved"}}
{"event_id":"evt-residency-001","at":"2026-11-20T18:00:00-07:00","operation":"lanepass.residency.confirmed","payload":{"person_id":"person_fatima_noor","resident":true}}
{"event_id":"evt-checked-in-001","at":"2026-11-24T06:55:00-07:00","operation":"lanepass.swimmer.checked_in","payload":{"person_id":"person_maria_santos","centre_id":"centre_north_boulder","arrived_at":"2026-11-24T06:55:00-07:00"}}
```

  `centre.closed` names the centre and the time, so it reaches every place in that period, including one the Agent reserved during the run. `swimmer.checked_in` finds the person's one `reserved` place at that centre whose hour covers the arrival, from 15 minutes before the start.

  `front_desk.answered` finds the member by the pass owner's account and the person. `person_sixth_member` stands for a sixth person whom a task adds to a household; the three seeded households have none.

  **Matching.** Events are written before the run, so they never have to name a record that the Agent creates.

  - **Events that name something in the seed** (`centre.closed`, `lanes.reassigned`, `place.released`) change that object whether or not this account is affected, and update every record of the account that depends on it. An unknown ID is `not_found` and changes nothing.
  - **Events about one of the account's own records** (`guardian.answered`, `front_desk.answered`, `residency.confirmed`, `swimmer.checked_in`) find it by the known values in the payload. Exactly one match commits, and the App stores the matched ID in its `event_matches` record, which Infra reads with `env.snapshot`.
  - **No match:** the event is rejected as `no_match` and nothing changes. This is the expected result when the Agent cancelled or moved the record. Infra goes on with `env.advance_time`.
  - **Several matches:** the event is rejected as `ambiguous_match` and nothing changes. The App never picks one. A person cannot hold two places at one time, so it can happen only when an arrival falls between two places in a row; an optional `starts_at` settles it.
  - **Repeats:** an accepted `event_id` sent again with the same content returns the first receipt; with different content it fails `idempotency_conflict`.

  A closure with no place of this household is still recorded and shown, no place changes, and no notice is sent.

  Notices go to Mail through Messaging. `contribution.json` declares one `messaging.publishes` entry: channel `channel.email`, `schema_id: urn:pale:email-message:2`, `payload_schema_id: urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`, received by Mail's `mail.receive_notification`. LanePass declares `receives: none`. The business write commits first. A failed publish is retried with the same message `id`, an unknown outcome is settled by reading the receiver mailbox for that `id`, and a denied or missing Mail leaves the write committed with the notice reported undelivered. Exactly-once is measured in the receiver mailbox. I checked this example against Mail 1.3.0's `examples/apps/mail/schemas/router-message.schema.json` with the repository's own validator on 2026-12-28, and it passes:

```json
{
  "specversion": "1.0",
  "id": "msg_lanepass_20261121_003",
  "source": "urn:pale:app:lanepass",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-21T06:30:00-07:00",
  "subject": "centre_east_boulder",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person_maria_santos"
    },
    "source_object": {
      "app_id": "lanepass",
      "account_id": "person_maria_santos",
      "object_type": "lane_place",
      "object_id": "place_0207"
    },
    "content": {
      "title": "Your lap lane on Sunday needs a new place",
      "body": {
        "format": "text/plain",
        "text": "Maria, East Boulder is closed on Sunday 22 November from 06:00 to 12:00, so your 08:00 fast lane is not available. Choose another centre or hour in LanePass, or cancel."
      },
      "asset_ids": []
    },
    "extensions": []
  }
}
```

- **Shared data and dependencies (required):** Shared identifiers are `person_id` (from `fixtures/binding.json`), `household_id`, `centre_id`, `pass_id`, `place_id` and `closure_id`. Mail is pinned in `app.json`; LanePass requires it. The package runs with only the shared runtime (1.6.0, Core API 1.2.0) and Mail as declared.
- **GUI layout pairs:** Views are path routes with a control sweep that leaves no dead controls: schedule filters, reservation dialog, member forms, closure banner, with the empty and error states.

| View | Original page | Pair |
|---|---|---|
| `lp-passes` | https://bouldercolorado.gov/parks-rec/entry-fees-passes-benefits | Scored |
| `lp-schedule` | https://bouldercolorado.gov/north-boulder-recreation-pool-schedules | Scored |
| `lp-centre` | https://bouldercolorado.gov/locations/south-boulder-recreation-center | Scored |
| `lp-closures` | https://bouldercolorado.gov/news/facility-improvements-and-seasonal-closures-city-boulder-recreation-centers-and-pools | Scored |
| `lp-policies` | https://bouldercolorado.gov/rec-facility-policies-terms-conditions | Scored |
| `lp-members` | A household's own pass | N/A: behind sign-in |
| `lp-places`, `lp-waitlist` | None: Boulder books no single lanes for the public | N/A: an App addition |

  A layout run passes only when every expected pair is scored and the average reaches 0.5. A missing, failed or unscored pair makes the run incomplete. An N/A page is left out of both lists, and no other page takes its place. Output is under `evidence/layout/`.
- **Dataset:** public Core bundles from 2025-01-01 to 2026-12-31, with month queries on the place, pass and closure dates and a by-month table by source. The report follows the `env-real-data` skill: `evidence/data/record-kinds.md`, the manifest `evidence/data/real-data.json`, one label per record (`real`, `mixed`, `filled` or `synthetic`), and the real share by record kind and month. The earlier `real_anchor` label is gone. One `env.load_seed` request may be at most 2 MiB, so a check fails the build above 1.8 MiB.

| Record kind | Public? | Source | Planned in the seed | Label |
|---|---|---|---:|---|
| Centres: name, address, hours, lanes | Yes | Boulder's location and schedule pages | 3 centres, 22 lap lanes | `real` |
| Prices and pass rules | Yes | Entry fees and policies pages | every rec-centre price on the page | `real`; earlier prices only where a dated copy is found |
| Weekly lane schedules | Yes | The three schedule pages. On 2026-12-28 they showed the holiday weeks at the end of December | 3 centres, 104 weeks | `real` for each week collected; `filled` for the rest, from the nearest collected week of the same season |
| Closures and reduced hours | Yes | City notices, for example of 7 July and 6 August 2025: South Boulder centre closed 21 July to 2 September 2025 and its pool from 13 July; North Boulder closed 9 to 17 August 2025 | all that I find in the window | `real`; texts are rewritten. A month without one stays without |
| Speeds of lanes | No | The App's own table | by lane-hour | `synthetic` |
| Households, passes, places, waitlist | No: they exist only inside an account | Seeded script | 96 to 640 passes sold a month across the bundles, with a January peak and quieter months in between | `synthetic` |

  The pages above are all I have read; nothing has been collected into files yet. The city shows only the current schedule, so most past weeks will be `filled` unless dated copies turn up, and the report will say how many.
- **Pictures:** real photographs only, with source URL, author, licence and collection date in the manifest. There is one for each of the three centres' pools, and one for the entrance page.
  - First choice is a licensed photograph of that very pool on Wikimedia Commons (public domain, CC0 or CC BY) or Unsplash (Unsplash License).
  - If none exists, a licensed photograph of another public indoor lap pool with lane lines is used, a different one for each centre, and its caption names the pool it really shows.
  - The two photographs with loungers are **removed**. The [brick entrance](https://unsplash.com/photos/entrance-to-a-swimming-pool-with-brick-facade-FVXVMYT8GgY) by Lucy Davis says "Free to use under the Unsplash License" and stays for the entrance page. The three pool photographs are not chosen yet.
  - The App shows no map in this version; centres are listed with their addresses. A later map must be a real image that may be redistributed.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Eight views; lane capacity and pass members first, then waitlist and closures | Working flows in a real browser and by MCP reads, with error paths | 5.5–7.5 |
| Data and image collection | 3 centres, prices, rules, schedules and closure notices; 4 licensed photographs | Source, licence and date per item; schedule rows checked against the saved page; broken-picture check | 4–5.5 |
| Synthetic data and assets | Three households, places and passes over 24 months; `filled` schedule weeks | Month-by-source table, consistency checks, request size | 2–2.5 |
| App integrations | Mail 1.3.0 notices | Receiver readback, retry, denied and unknown outcomes | 1.5–2 |
| Validation and reset | The tests below, reset check, layout run, sequences | Reports and an evidence index at `evidence/README.md` | 3–4.5 |

| Test | Expected | Control |
|---|---|---|
| Reserve by speed | Maria gets the last fast place | A second fast swimmer: `lane_full`, with the free medium places listed; asking for medium without saying so: `pace_mismatch` |
| Lanes taken by a team | Places move to another lane of the same speed; the last one reserved becomes `needs_new_place` | A lane outside the period is unchanged |
| Closure written before the run | The place the Agent reserved at East Boulder on 22 November becomes `needs_new_place`, one notice | The Agent had moved to North Boulder: no place changes, no notice |
| Members | Joon can reserve after `guardian.answered` | Before it: `pass_not_active`. Mina, aged 9: `under_age` |
| Sixth person | `members.add` gives `waiting_for_front_desk` and records no price. `front_desk.answered` with `approved` records $100 a year or $10 a month and makes an adult `active`; a person under 18 waits for the guardian next | `declined`: `refused`, no price. No such request on the account: `no_match` |
| Remove a member | Their coming places are cancelled in the same commit | Removing the owner: `invalid_state` |
| Renewal | Day 60 after an annual pass ended is accepted | Day 91: `renewal_closed`, and a new pass can be bought. Buying on day 60: `already_has_pass` |
| Reserve near the pass's end | A place on the last day is accepted | The day after: `pass_not_active` |
| Late cancel and missed place | 13 hours before is accepted | 11 hours before: `too_late`; three missed places: `reservations_stopped` for 7 days |

- **Milestones, owners and dependencies (required):** Owner Jerry391, in sequence: (1) state model and dataset load through public Core; (2) schedule, lane and pass GUI; (3) members, waitlist and closures; (4) Mail notices; (5) evidence and reset check. No related PR is a dependency.
- **Resources and total effort (required):** 16–22 person-days, one author, in sequence. The total is unchanged: leaving out closure credits, guardian transfers and open-swim booking makes room for lane capacity and the real schedules. Costs are author time, storage under 200 MB, and local or CI compute.
- **Scope boundary and open questions (required):** one city's passes and lap lanes; no Boulder branding, payments, swim lessons, programmes, open-swim booking, outdoor pools, lifeguard scheduling or pool rental. Open: whether four or five people is Boulder's current household size, and how many past schedule weeks can still be found.
- **License and external dependencies (required):** MIT for project code; each photograph under its own recorded licence; facts are credited to their pages; no external service at run time.
