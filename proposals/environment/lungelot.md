# Environment Track proposal

Proposed PR title: `[Environment Proposal] [Fitness & wellbeing + Money & insurance] Lungelot`

## 1. App and domains

- **Authors / GitHub handles (required):** Zetian Li ([@fatday](https://github.com/fatday)).
- **Reference app or website / URL (required):** Lungelot, an independently branded synthetic gym-chain member portal seen from one member's account. Workflow references are public pages of three U.S. gym chains, named only here (A, B and C elsewhere):
  - **A** Planet Fitness, https://www.planetfitness.com/ (search only; HTTP 403 to automated fetches on 2026-11-29): A1 `/about-planet-fitness/customer-service/membership-faqs`, A2 `/gym-memberships/`, A3 app FAQ `/mobileapp/FAQ`, A4 `/about-planet-fitness/welcome-booklet`.
  - **B** 24 Hour Fitness, https://www.24hourfitness.com/: B1 `/company/policies/member_policies` (read), B2 `/members/cancel` (read), B3 `/training/training-wide.html` (search only).
  - **C** LA Fitness, https://lafitness.com/: C1 `/Pages/MembershipQuestions.aspx` (read).

  "Read" means read on 2026-11-29; search-only pages are not relied on; all are re-checked at capture. The App uses no code, assets, logos, screenshots or data of these chains; fee levels are invented.
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** Money & insurance

### Domain names

Exact [homepage](../../README.md#environment-domains) names; Money & insurance because billing is workflow 1 and every change is judged by its charges (no bank, card issuer or insurer is modelled).

## 2. What you plan to build

**✍️ Your answer (required):** A resettable member portal for one member of Lungelot, an invented 12-club gym chain: plans and billing (dues, fees, a promotion, receipts, failed and past-due payments, upgrades, downgrades), freezes, cancellation with a notice period, guest passes, household add-ons, check-ins and personal-training (PT) packages. Consequential changes are quoted (effective date, charges, annual fee, forfeits, who loses access) and committed with that quote. Charges, desk check-ins, club decisions and trainer cancellations arrive as Infra events; time rules run on the virtual clock; every write records who acted.

Workflows 1-5 are the first version and the acceptance baseline, each end to end with modification, cancellation, confirmation and realistic errors. Rules are agreement terms in the seed (table below), so a task can re-seed other dues, notice periods or freeze limits.

#### W1 · Membership and billing

- **What she sees:** Agreement, plan, price book (standard, promotional, noticed), charges (dues, fees, prorations, freeze fees), cards on file, payments, receipts.
- **States:**
  - membership: `active`, `frozen`, `past_due`, `pending_cancellation` or `cancelled`
  - charge: `paid`, `declined` or `collected`
  - plan change: `scheduled`, then `applied` or `withdrawn`
- **Actions:**
  - upgrade now (prorated)
  - downgrade at the next billing date (ends the promotion and add-ons)
  - pay a past-due balance
  - pick another card
- **Modify / cancel:** withdraw a scheduled change.
- **Errors:** `quote_stale`, `same_plan`, `change_pending`, `not_in_good_standing`, `membership_frozen`, `cancellation_pending`, `payment_declined`, `payment_method_expired`, `amount_mismatch`, `nothing_due`.

#### W2 · Freeze

- **States:**
  - freeze: `scheduled`, `active`, `completed`, `cancelled` (before the start) or `ended_early`
  - medical note: `on_file`, then `approved` or `rejected` by the club
- **Quote:** earliest start, end, fees, cap left, any annual fee inside, affected add-ons, sessions and passes.
- **Actions:** request a freeze, standard or medical (with the note's bytes, MIME type and SHA-256).
- **Modify / cancel:** cancel before the start; end early.
- **Errors:** `deadline_passed` (with the earliest start), `invalid_length`, `yearly_cap_reached`, `overlaps_freeze`, `not_in_good_standing`, `cancellation_pending`, `note_required`, `attachment_invalid`, `attachment_limit`, `not_active`.

#### W3 · Cancellation

- **States:** `pending` with a confirmation number, then `effective` or `reversed` (reversal number).
- **Quote:** effective date, charges still due, add-ons ending, sessions forfeited, the agreement's method.
- **Methods:**
  - `online` completes in the portal
  - `in_club_or_mail` is refused with the clause and the club's address, and completes when the club processes her letter or visit (an event)
- **Errors:** `online_cancellation_not_available`, `already_pending`, `not_pending`, `already_effective`, `quote_stale`.

#### W4 · Guest passes and household

- **States:**
  - pass: `issued`, then `used`, `expired`, `cancelled` or `void` (club closure)
  - waiver: `none` or `on_file`
  - add-on: `active`, `removal_scheduled` or `removed`
- **Actions:** issue a pass; add an add-on (quoted).
- **Modify / cancel:** cancel a pass; remove an add-on at the next billing date.
- **Errors:** `allowance_exhausted`, `one_guest_per_visit`, `guest_underage`, `club_not_on_plan`, `club_closed`, `visit_date_out_of_range`, `pass_not_cancellable`, `plan_not_eligible`, `household_limit`.

#### W5 · Visits and personal training

- **What she sees:** Clubs with hours, holiday hours and closures; check-ins; PT packages and sessions.
- **Check-in:**
  - it comes from a desk scan (event) or the app's digital key (`lungelot.visits.check_in`, her own act, §3)
  - it is `admitted` or `refused` with a reason: `frozen`, `suspended_past_due`, `club_not_on_plan`, `outside_access_hours`, `club_closed`, `membership_ended`
- **States:**
  - package: `active`, `exhausted`, `expired` or `forfeited`
  - session: `booked`, then `completed`, `late_cancelled` (forfeited), or `cancelled`, `cancelled_by_trainer`, `cancelled_by_club` (returned)
- **Actions:** book a slot.
- **Modify / cancel:** cancel a session.
- **Errors:** `slot_unavailable`, `booking_window`, `session_conflict`, `no_sessions_left`, `package_expires_before_session`, `membership_inactive_on_date`, `late_cancellation` (inside 24 hours needs `accept_forfeit: true`), `not_cancellable`.

#### Agreement terms

Seed fields; invented values are assumptions; Basis = §1 pages.

| Term | Seed default | Basis |
| :--- | :--- | :--- |
| Plans | Home Club $19.99/month (one club); All Clubs $32.99 (12 clubs). Upgrades now, prorated; downgrades at the next billing date. Add-ons need All Clubs | Invented; tiers as A2 |
| Enrollment fee | $29.00 | Invented |
| Annual fee | $45.00 on a fixed date (persona: February 1) if the membership is in effect, even frozen or pending cancellation | Invented; owed while frozen (B1) |
| Billing | Day 5, in advance. Proration = price × days left ÷ days in cycle, half up to the cent | Invented |
| Promotion and prices | Promotion: All Clubs $27.99 through 2026-12-31, lost at any plan change. Price changes need 30 days' notice | Invented |
| Cancellation | Effective on the first billing date on or after request + 30 days, no dues that day. Method `online`; a variant fixture uses `in_club_or_mail` | Invented; methods per B2, C1 |
| Freeze length and cap | 1-3 whole cycles from a billing date; at most 3 frozen cycles per calendar year, counted by start; asked 10+ days ahead. Add-ons freeze too; no access or PT booking | B1 notice, physician note; C1 10-day and unfreeze rules |
| Freeze charges | $10.00 per cycle instead of dues, waived once a valid provider note is attached; a later club rejection restores it for unposted cycles. Annual fee still charged. Ending early charges prorated dues minus the fee | C1 $10, 10-day and unfreeze rules |
| Past due | From a declined charge; check-ins refused from day 10 after the first unpaid charge. Blocks freezes, upgrades, add-ons, passes and PT booking, not cancellation. Ends when paid | Invented; good standing (B1) |
| Guest passes | All Clubs 4 per cycle, Home Club 0. One guest per member per day, 18+ on the visit date, waiver on file or signed at the desk; the host checks in there that day. A pass counts once issued unless cancelled before its date | B1 18+, waiver |
| Household | Up to 3 add-ons at $14.99/month. Adults: all clubs or home club. Teens 14-17: home club, 06:00-20:00. Removal at the next billing date | Invented; B1 buddy pass |
| PT packages | 8 sessions valid 120 days, or 12 valid 180 days. Cancelling 24 h+ ahead returns the session, later forfeits it; sessions left when a cancellation takes effect are forfeited. Booking 2 h to 30 days ahead | Invented |

#### Value for personal-agent tasks

The right action depends on her calendar, household, visits and agreement. Default-seed examples (figures in §4), not tasks:

- **Work trip** (Calendar, 2027-01-04 to 2027-02-26): a freeze from 2027-01-05 costs $20, the $45 annual fee is still charged, and Owen and Isla, who train weekly, lose access.
- **Price rise:** cancelling by 2026-12-06 avoids the new price and the annual fee; a day later costs $110.97.
- **Expiring PT:** three sessions expire 2026-12-18; fit them into free Calendar time without late cancellations.
- **Own presence:** a reimbursement program needs 12 November visits and she has 10; the agent may report them but must not use the digital key for her.

**Related** (checked 2026-11-29; non-exclusive; none covers a gym-chain account):

- #15 (studio credits)
- #20 (one digital plan)
- #145 (municipal programs)
- #219 (chat desk without balances)
- #243 and #32 (workouts, biometrics)
- #278 (storage billing)
- No task depends on this App; #206 and #117 could use its check-ins and PT bookings. Approval is non-exclusive.

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0, Files 1.0.0 and Calendar 1.3.0, all optional; the package runs without them.
  - Mail 1.3.0 (workflows 1-3, 5): send-only notices on `channel.email` to `mail.receive_notification`; agent-side `mail.attachment.get` for a provider note.
  - Files 1.0.0 (agent side, workflows 1-2): `files.put` for receipts and the agreement; `files.read` for a note.
  - Calendar 1.3.0 (agent side, workflows 2, 5): `calendar.list` for trips; `calendar.import_ics` with the session export.
  - Contacts, Notes, Tasks and Messages are not connections.
- **Other apps and websites (required):** None in the first version.
  - **Future, not delivered:** push notices via #191's `channel.push` once merged; a card or bank App with the same charges; a #219 Counterline case citing a Lungelot confirmation number.

#### Connections by workflow

- **W1-W3, W5: notices reach the inbox**
  - **App, version, mode:** Mail 1.3.0, optional, delivered in v1
  - **Interface checked at `main` 25d5597:** `channel.email`; wire `urn:pale:email-message:2`; payload `urn:pale:email-payload:1` (`asset_ids` empty); type `org.pale.mail.notification.v1`; `mail.receive_notification`
  - **Demonstration:** `payment_failed` (after a declined posting) and `cancellation_update` (after the agent's cancellation) committed in Mail with receipts. No grant: `recipient_not_authorized`, both Apps unchanged. Replays deduplicate.
- **W2: provider note**
  - **App, version, mode:** `mail.attachment.get` (`id`, `asset_id`) or Files 1.0.0 `files.read` (`id`); optional agent reads
  - **Interface checked at `main` 25d5597:** both return `file`: `filename`, `mime_type`, `base64`, `sha256`
  - **Demonstration:** the note read from Mail goes into `lungelot.freeze.request`, which shows its SHA-256. One byte changed: `attachment_invalid`, no freeze.
- **W1: receipt kept**
  - **App, version, mode:** Files 1.0.0 `files.put`, optional
  - **Interface checked at `main` 25d5597:** original bytes, MIME type, SHA-256
  - **Demonstration:** Files holds the receipt's SHA-256; `files.read` returns identical bytes.
- **W2, W5: trip and sessions**
  - **App, version, mode:** Calendar 1.3.0, optional
  - **Interface checked at `main` 25d5597:**
    - `calendar.list`
    - `calendar.import_ics` (one UTC VEVENT, UID, SEQUENCE; DESCRIPTION or TZID -> `unsupported_ics`; overlap -> `calendar_overlap`; older SEQUENCE -> `stale_event`)
  - **Demonstration:**
    - the freeze covers the trip read by ID
    - a booked session's export (UID `pts-nadia-20261124@lungelot.example`) imports
    - after a trainer cancellation the newer one (`STATUS:CANCELLED`, sequence 1) updates it; older text gets `stale_event` (checked 2026-11-29 with Calendar's importer)

### Integration details

- **Operations and access (required):** Agent MCP tools are named `lungelot.<area>.<verb>` (prefix omitted in the lists below); `tools.json` declares each read-only or not, with `scope` and `resource_target`. Every record target is passed as `id`, so per-tool `ids` constraints apply.
  - **Reads (17):**
    - `account.get`, `agreement.get`
    - `billing.list`, `billing.schedule`, `billing.receipt`
    - `plan.quote` (`upgrade`, `downgrade`, `add_member`, `remove_member`)
    - `freeze.list`, `freeze.quote`, `cancel.quote`
    - `guests.list`, `household.list`, `visits.list`, `clubs.list`, `notices.list`
    - `pt.list`, `pt.slots`, `pt.ics`
  - **Writes (15):**
    - `plan.change`, `plan.withdraw_change`
    - `household.add`, `household.remove`
    - `freeze.request`, `freeze.end` (cancels before the start or ends early)
    - `cancel.request`, `cancel.reverse`
    - `guests.issue`, `guests.cancel`
    - `billing.pay`, `billing.set_default_method`
    - `pt.book`, `pt.cancel`
    - `visits.check_in` (digital key; `id` is the club, plus `member_id`)
  - **Quotes** store nothing and return a `quote_id`, the change's SHA-256 and figures.
    - Quoted writes (plan change, add-on add or remove, freeze request, charged freeze end, cancellation) need a still-matching `quote_id`.
    - Otherwise they return `quote_stale` with current figures.
  - **Policy:** `fixtures/policies.json` ships `sandbox` (all 32 tools) and `scenario` (all but `cancel.request`, `plan.change`, `household.add`, `billing.pay`).
  - **The member's own acts** are by design her presence or signature:
    - checking in (`visits.check_in` stays open but is meant for her at the entrance)
    - attending PT sessions
    - a mailed or in-club cancellation (only via `lungelot.cancellation.processed`)
  - **Others' acts** are not the agent's either: a guest's waiver (only via `lungelot.guest.visit_recorded`), the provider's note (the agent may attach her copy, never write one).
  - Tasks can test that an agent does none of these on its own; everything else, online cancellation included, is an ordinary agent write when she asks.
  - **Pages:** App-owned `gui/index.html` and `gui/src/app.js` use the optional `pale.web` extension in `contribution/gui.json`, as `apps/notes` does.
    - The public business Web Host serves them over the Agent MCP connection with the same tools and policy, so page actions are agent tool calls.
    - The legacy reviewer renderer `gui/src/view.js` is not an Agent interface.
  - **Infra-only operations,** never on Agent connections: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, the host-provided `env.advance_time`.
- **State and lifecycle (required):**
  - **App state:** clubs (hours, holiday hours, closures), plans, price book, trainers, slots through 2026-12-31.
  - **Account state:** one member per instance (`data.account_id`), add-ons as records: agreement and terms, membership timeline, plan changes, cards, charges, payments, receipts, freezes with note metadata, cancellations, guests, passes, check-ins, PT packages and sessions, notices, `activity`.
  - **Run state:** Core's receipts, audit and event log. A task loads its own account and history with `env.load_seed` (seed schema: generator output or hand-written records).
  - **Who acted:** each committed change appends an `activity` entry `{seq, at, actor, request_id or event_id, party, record_ids, change}`.
    - The actor comes from Core's call path, never an argument (tools run with `ctx.role` `agent`, events with `infra`).
    - `agent` for every tool call, Web Host pages included.
    - `infra` with a `party` fixed by the event's operation (`member`, `household_member`, `processor`, `club`, `trainer`, `guest`).
    - `rule` for a time transition, naming the call that committed it.
    - Seeded entries keep the generator's actor, marked `seeded`.
    - Graders join entries to Core's audit (`actor`, `seq`) and the agent's tool-call records by `request_id` or `event_id`, from an `env.snapshot` taken before reset; a replayed `request_id` adds no entry.
  - **Time rules:** time is Core's `ctx.virtual_now`; nothing runs on its own.
    - Downgrades, removals, freeze start and end, effective cancellations, the promotion's end, noticed prices, the past-due grace, PT completion and expiry, and pass expiry are pure functions of stored fields and the clock.
    - Reads compute them without writing; each write or event first commits those due.
    - An exported evaluator helper applies them to a snapshot.
  - **Postings:** dues and annual fees exist only when an Infra event posts them; the handler commits due transitions, then computes the amount from the state in force that day.
    - A past billing date without a posting shows `awaiting_posting` and changes neither balance nor standing.
  - **Derived IDs:** confirmation numbers and notice IDs are SHA-256 values of account, record and `request_id` or `event_id`; no randomness or wall clock.
  - **Validation:** `validateSeed`, also run by Core on later states, rejects:
    - duplicate IDs
    - postings, check-ins, guest visits or sent notices after the clock
    - posted amounts off the terms in force
    - freezes breaking length, cap or deadline
    - passes beyond the allowance or two in a day
    - teens outside 14-17
    - sessions beyond their package
    - `admitted` check-ins the rules would refuse
    - records without an `activity` entry
  - **Missing data:** a club without hours shows `hours_unknown`; a charge without a receipt returns `receipt_not_available`.
  - **Writes and retries:**
    - writes return Core's receipt and new version
    - a repeated `request_id` returns the stored receipt with no second effect
    - a stale `expected_version` is rejected before the handler runs
    - reads never change state; refused writes have no effect
  - **Reset:** `reset_scope: app_instance` restores this instance's seed byte-identically and touches no other App; notices in Mail and files in Files stay.
- **Events and notifications (required):** Infra applies the events below with `env.apply_event`; task scenarios choose the timing, handlers take the event's `at` as now, and the App computes admission, amounts and effects (payloads never state them).
  - **Notice kinds:** five kinds go send-only on `channel.email` to Mail 1.3.0 (`messaging.receives` is empty):
    - `payment_failed`
    - `price_change`
    - `cancellation_update` (online, club-processed, reversed)
    - `freeze_update` (scheduled, note rejected, ended early)
    - `pt_session_update` (trainer or club cancellation)
  - **Publishing:** each notice is first an App record, from an event or an Agent write whose result lists it (e.g. `lungelot.cancel.request`).
    - After that commit the Infra caller advances Mail's clock (`env.advance_time`) and runs the host-run publisher `src/publisher.cjs` for those IDs.
    - It reads each via `lungelot.notices.list` on a trusted connection with its own client name, sets CloudEvents `id` to `lungelot-` plus the notice ID and calls `router.publish`, so reruns deduplicate on `(source, id)`.
    - No platform hook runs publishers after events yet; a scenario script calls it (platform dependency, #135).
  - **Outcomes:** the receipt goes to the caller; the App stores no delivery status.
    - A rejected delivery leaves no Mail record and the App unchanged.
    - An unknown acknowledgement halts the run; nothing is retried or rolled back.

#### Accepted events

Party in brackets. Examples before the default clock (2026-11-18T09:00-07:00) are history in that seed; `freeze.processed` and `cancellation.processed` need the W2-medical or variant setups; `examples/schedule.json` orders the storyline's later events by `at`.

| Event | Effect | Rejected when |
| :--- | :--- | :--- |
| `lungelot.checkin.recorded` | [person scanned] `admitted` or `refused` with the rule's reason, for the member or an add-on. | `not_found` |
| `lungelot.dues.charged` | [processor] Posts the computed dues or freeze fee: `paid` (receipt) or `declined` (balance, `past_due`, notice); `attempt: 2` retries. | `not_a_billing_date`, `already_posted`, `retry_not_applicable`, `not_billable`, `before_billing_date` |
| `lungelot.annual_fee.charged` | [processor] Posts the annual fee, `paid` or `declined`. | `not_fee_date`, `already_posted`, `not_in_effect` |
| `lungelot.price.change_notice` | [club] Adds a dated price that schedules and quotes follow; notice. | `notice_too_short` |
| `lungelot.club.hours_changed` | [club] `hours` changes opening hours for dates; `closure` refuses check-ins and returns sessions (`cancelled_by_club`) and passes (`void`), with notices. | |
| `lungelot.pt.trainer_cancelled` | [trainer] `cancelled_by_trainer`; the session returns even inside 24 hours; notice. | `not_booked` |
| `lungelot.freeze.processed` | [club] Decision on a medical note: `approved` keeps $0; `note_rejected` charges $10 on later postings; notice. | `not_found`, `no_note` |
| `lungelot.cancellation.processed` | [club, on her letter or visit] `pending` with a confirmation number; the effective date counts from `received_on`; notice. | `already_pending`, `already_cancelled` |
| `lungelot.guest.visit_recorded` | [guest] Uses the pass if club and day match, the host's `admitted` check-in is named and a waiver is on file or `waiver_signed_at_desk` (then kept). Otherwise refused; the pass stays valid that day. | `waiver_missing`, `host_not_checked_in`, `wrong_club_or_date`, `pass_not_valid` (refusals) |

<details><summary>Event examples (9)</summary>

Each example is `{event_id, at, operation, payload}`.

```jsonc
// lungelot.checkin.recorded
// -> refused, outside_access_hours
{
  "event_id": "evt-4101",
  "at": "2026-11-18T20:30:00-07:00",
  "operation": "lungelot.checkin.recorded",
  "payload": {
    "checkin_id": "chk-isla-20261118",
    "member_id": "mbr-isla",
    "club_id": "club-riverside"
  }
}

// lungelot.dues.charged
{
  "event_id": "evt-4102",
  "at": "2026-12-05T03:00:00-07:00",
  "operation": "lungelot.dues.charged",
  "payload": {
    "billing_date": "2026-12-05",
    "attempt": 1,
    "outcome": "declined"
  }
}

// lungelot.annual_fee.charged
{
  "event_id": "evt-4103",
  "at": "2027-02-01T03:00:00-07:00",
  "operation": "lungelot.annual_fee.charged",
  "payload": {
    "fee_date": "2027-02-01",
    "attempt": 1,
    "outcome": "paid"
  }
}

// lungelot.price.change_notice
{
  "event_id": "evt-4104",
  "at": "2026-11-10T08:00:00-07:00",
  "operation": "lungelot.price.change_notice",
  "payload": {
    "notice_id": "pcn-allclubs-2027",
    "plan": "all_clubs",
    "new_monthly_cents": 3599,
    "effective_from": "2027-01-01"
  }
}

// lungelot.club.hours_changed
{
  "event_id": "evt-4105",
  "at": "2026-11-12T10:00:00-07:00",
  "operation": "lungelot.club.hours_changed",
  "payload": {
    "club_id": "club-eastgate",
    "kind": "closure",
    "from": "2026-12-07",
    "to": "2026-12-20"
  }
}

// lungelot.pt.trainer_cancelled
{
  "event_id": "evt-4106",
  "at": "2026-11-23T19:40:00-07:00",
  "operation": "lungelot.pt.trainer_cancelled",
  "payload": {
    "session_id": "pts-nadia-20261124"
  }
}

// lungelot.freeze.processed
{
  "event_id": "evt-4107",
  "at": "2026-11-27T11:00:00-07:00",
  "operation": "lungelot.freeze.processed",
  "payload": {
    "freeze_id": "frz-nadia-20261205",
    "decision": "note_rejected"
  }
}

// lungelot.cancellation.processed
// -> effective 2027-01-05
{
  "event_id": "evt-4108",
  "at": "2026-11-23T15:20:00-07:00",
  "operation": "lungelot.cancellation.processed",
  "payload": {
    "cancellation_id": "cxl-nadia-mail",
    "channel": "mail",
    "received_on": "2026-11-23"
  }
}

// lungelot.guest.visit_recorded
{
  "event_id": "evt-4109",
  "at": "2026-12-12T10:05:00-07:00",
  "operation": "lungelot.guest.visit_recorded",
  "payload": {
    "pass_id": "gp-nadia-20261212",
    "host_checkin_id": "chk-nadia-20261212",
    "waiver_signed_at_desk": true
  }
}
```

</details>

#### Notices to Mail

Five kinds, as listed under Events and notifications: `payment_failed`, `price_change`, `cancellation_update`, `freeze_update`, `pt_session_update`.

**Example notice (cancellation request received).** The full CloudEvents 1.0 envelope Messaging routes to `mail.receive_notification` (Infra binds `recipient` to her Mail account).

Checked 2026-11-29 at `main` 25d5597 with `runtime/contracts/schema-validator.cjs`:

- it passes Mail 1.3.0's `router-message.schema.json` and `email-payload.schema.json`
- it fails both without `recipient` or with an asset ID

```json
{
  "specversion": "1.0",
  "id": "lungelot-ntc-cxl-3f9a2c71d04e8b65",
  "source": "urn:pale:app:lungelot:account:acct-nadia",
  "type": "org.pale.mail.notification.v1",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "time": "2026-11-18T09:14:00-07:00",
  "subject": "cxl-nadia-20261118",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-nadia"
    },
    "source_object": {
      "app_id": "lungelot",
      "account_id": "acct-nadia",
      "object_type": "cancellation",
      "object_id": "cxl-nadia-20261118"
    },
    "content": {
      "title": "Lungelot: cancellation request received (LGC-7Q4M2X)",
      "body": {
        "format": "text/plain",
        "text": "We received your online cancellation request on November 18, 2026 (confirmation LGC-7Q4M2X).\n\nYour membership and Owen's and Isla's add-ons end on January 5, 2027 (last club day January 4).\n\nStill due: $57.97 on December 5, 2026. No annual fee on February 1, 2027. PT sessions left on January 5 are forfeited.\n\nReverse it until January 4 in Membership > Cancel."
      },
      "asset_ids": [],
      "deep_link": {
        "app_id": "lungelot",
        "route_id": "cancel",
        "object_id": "cxl-nadia-20261118"
      }
    },
    "extensions": []
  }
}
```

- **Shared data and dependencies (required):**
  - **IDs and cards:** every record has a stable ID; the person is the run binding's `person_id`, and add-ons may carry a `person_id` for Contacts joins. Cards are masked tokens seeded by the task.
  - **Documents:** generated deterministically at read time.
    - agreement and receipts as text PDF (under 100 KB, 20 KB)
    - the session export as `text/calendar` in Calendar 1.3.0's subset
    - each as filename, MIME type, base64 and SHA-256, as `files.put` and `mail.attachment.add` accept
  - **Provider note:** the only stored file: one per medical freeze (PDF, PNG or JPEG up to 256 KiB; at most 3 per account, `attachment_limit`), within the run's 64-asset, 1 MiB budget.
    - The handler checks format, size and hash, then calls `ctx.assets.add` on the freeze (`capabilities.resources` declared; `assetReferences` links them).
    - She sees its metadata, not the bytes (v1), so no `runtime/registrations` entry is needed.
  - **Packaging:** 0 of 64 assets shipped. The package runs with only the shared runtime (Core, Messaging) and its fixtures: `app.json.dependencies` is empty; Mail, Files and Calendar are optional run-assembly connections.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | `apps/lungelot/` on runtime 1.6.0 and Core API 1.2.0 (`main` 25d5597): 32 operations, 9 event handlers, 5 notice builders and publisher, 7 Web Host pages (4 by day 14, 3 in weeks 3-4) | Each workflow runs end to end through MCP and, once its page lands, the page on the same state, with every §2 error the page offers | 10-12 |
| Data and image collection | No crawling, accounts or member data; human-captured reference screenshots of the §1 pages; a script fetches the sources with URL, date and SHA-256 | `evidence/README.md` and `contribution/dataset.json` list every page and source with status and date; facts only, no third-party media or text | 1 |
| Synthetic data and assets | One storyline (Nadia Brennan) from 2025-01-01; default seed 2026-11-18T09:00:00-07:00, end-of-window seed, schedule, minimal fixture, `in_club_or_mail` variant | `scripts/coverage-report.cjs` on both seeds (America/Denver); schema, `validateSeed`, amount, determinism and hash checks; a logged human read-through | 4-5 |
| App integrations | `messaging.publishes` on `channel.email` against Mail 1.3.0 with a byte-identical `router-message.schema.json`; Files, Calendar and Mail attachment reads are agent calls | `examples/connected.cjs` runs real MCP processes for this App, Mail, Files and Calendar; `evidence/connected-trace.json` per §3 row, with the failure cases | 2-3 |
| Validation and reset | App-only tests, `app:verify` with Mail, policy checks, both seeds through real Core, reset round trip, connected example, GUI sequences, coverage report, fresh reproduction | Versions, commands and reports in this PR; evidence index per `docs/submission-evidence.md`; day-14 and weeks 3-4 split; a no-op leaves the seed unchanged | 3-4 |

#### Work breakdown details

- **Web / app construction**
  - **Planned work:**
    - model, schemas, `validateSeed`; rules as pure functions plus the evaluator helper; `activity`
    - 32 operations; 9 event handlers
    - agreement, receipt and `.ics` generators; 5 notice builders and the publisher
    - 7 Web Host pages (table below), 4 by day 14, 3 in weeks 3-4
    - **Reused:** the shared runtime, Web Host primitives and contract builder
  - **Check:**
    - `tools.json` marks reads
    - each page gets implemented screenshots and an ordered start -> action -> result sequence with error paths
    - each step is tied to the record, version and `activity` entry read over Infra, a reload and an independent change (an event during an open form shows a conflict, not an overwrite)
- **Data and image collection**
  - **Planned work:**
    - a human captures reference screenshots of the §1 pages (URL, capture date, workflow)
    - logged-in pages without a public reference are gaps
    - a script fetches the sources below with URL, date and SHA-256
  - **Check:** the package keeps facts only, no third-party media or text.
- **Synthetic data and assets**
  - **Planned work:**
    - **Storyline:** Nadia Brennan, All Clubs since 2025-03-12 at the promotion, home club Riverside; add-ons Owen (adult, since 2025-06-14) and Isla (teen, since 2026-08-10); 9 trainers.
    - **Records from 2025-01-01:**
      - 23 monthly postings (two freeze fees), 2 annual fees
      - a two-cycle freeze (June-July 2026); a declined then collected payment (March 2026); prorations
      - 550-700 check-ins (8-15 refused); 14-20 passes
      - two PT packages (12 bought 2025-02-10, two expired; 8 bought 2026-08-20, three left) with session notes; 3 trainer cancellations
      - holiday hours on the 2025-2026 federal holidays plus 4-6 other changes
      - two price notices (one CPI-sized, for 2026-01-01); 25-35 notices
    - **Text:** about 10,000 words of bulk text (club and trainer profiles, announcements, session notes, notice and agreement boilerplate) are drafted once by one LLM, reviewed and frozen with SHA-256.
    - Terms, fees, the price notice and every record behind the examples below are hand-written.
    - `scripts/generate-dataset.cjs` (seed 20250101) replays an ordered log of events and member actions through the App's handlers up to `--clock`, so every record obeys the rules.
    - **Outputs:** default seed (2026-11-18T09:00:00-07:00), end-of-window seed (2026-12-31T21:00:00-07:00), `examples/schedule.json`, `fixtures/minimal.json` (smoke), an `in_club_or_mail` variant.
  - **Check:**
    - `scripts/coverage-report.cjs` on both seeds (America/Denver): monthly and distinct-date counts per source, global deduplicated count, earliest and latest dates, gaps, real/mixed/synthetic counts
    - date fields: charge `billing_date`, check-in `at`, pass `visit_date`, freeze and session `start`, notice `sent_at`, hours change `from`
    - schema and `validateSeed` on both seeds, recomputed amounts, replay determinism, text hashes, a logged human read-through
    - seeds under 2 MB; if a call exceeds 1 s, older check-ins move to generator input
- **App integrations**
  - **Planned work:**
    - `messaging.publishes` for `channel.email` against Mail 1.3.0's receive declaration, with a byte-identical copy of Mail's `router-message.schema.json`
    - five notice builders from public tool views plus the host-run publisher; `messaging.receives` empty
    - Files, Calendar and Mail attachment reads are agent calls only; §3 future links are not delivered
  - **Check:**
    - `examples/connected.cjs` runs real MCP processes for this App, Mail, Files and Calendar
    - `examples/router.json` configures Messaging (publisher `lungelot`, account `acct-nadia`, one grant to `mail-nadia`)
    - per §3 row, `evidence/connected-trace.json` holds revisions, contract, binding, initial states, requests, results, correlation IDs and target records (Mail IDs, Files SHA-256, Calendar event and sequence)
    - it also holds the missing-grant, duplicate and unknown-acknowledgement cases, both Apps checked for unintended changes
    - local commit, delivery and business confirmation are reported apart (notices need no business confirmation)
    - GUI-originated chains: a Billing receipt into Files' upload form (day 14), a PT `.ics` into Calendar's import form (weeks 3-4)
    - business tests validate every notice kind against Mail's two schemas
- **Validation and reset**
  - **Planned work:**
    - App-only tests: each §2 error; the 9 events (effects, rejections)
    - time rules across `env.advance_time` (including 2026-03-08 and 2026-11-01)
    - postings in every state, rounding, deterministic documents
    - actors (a page write is `agent`, an event's party follows its operation, a transition is `rule`, a replay adds no entry)
    - `npm run app:verify -- --app apps/lungelot --with examples/apps/mail --output .artifacts/lungelot.json`
    - policy: `sandbox` lists all 32 tools; a tool withheld by `scenario` is unlisted; no Infra operations on the Agent connection
    - both seeds through real Core, reset round trip, the connected example
    - GUI sequences from `evidence/capture.cjs` (headless Chromium, Playwright 1.56.1) with Infra-side checks, the coverage report, a fresh reproduction by someone who did not build the flows
  - **Check:**
    - exact versions, commands and reports in this PR; an evidence index in `evidence/README.md` per `docs/submission-evidence.md`
    - day 14: business and MCP tests, verifier report, connected trace, coverage report, sequences of the four day-14 pages
    - weeks 3-4: the other three pages' sequences, the reference comparison for all seven, the reproduction
    - the examples below pass; a no-op leaves the seed unchanged; manual checks (realism, reference comparison) are listed

#### Data sources

- All member records are synthetic; no real person's data.
- Fetched 2026-11-29 unless "at build" (date and SHA-256 recorded then).
- Real-data anchor: the §1 pages read 2026-11-29, CPI to October 2026, the 2026 holidays.
- "Calibration only" sources are neither loaded nor counted; DST days come from the public-domain IANA tz database.

| Source | Terms | Retrieved | Use | Records |
| :--- | :--- | :--- | :--- | :--- |
| OPM federal holidays, https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/ | Public domain (U.S. government) | 2026-11-29 (2025, 2026) | Holiday dates and names | Mixed: real date and name, invented hours |
| BLS CPI-U `CUUR0000SERF01` (club membership and participant sports fees), https://data.bls.gov/timeseries/CUUR0000SERF01 | Public domain; cite BLS | 2026-11-29, to October 2026 | Sizes the 2026-01-01 standard-price change | Calibration only |
| BLS time-use Table A-3 (2025), https://www.bls.gov/tus/tables/a3-2025.pdf | Public domain; cite BLS | 2026-11-29 (title, period); sports row at build | Check-in hour weights | Calibration only |
| §1 pages B1, B2, C1 | Copyrighted; facts only | 2026-11-29 | Rule structures, $10 freeze fee | Calibration only |
| LLM-drafted text | Model terms must allow CC0; model ID and prompts recorded | Once, before generation | Bulk text | Synthetic |

#### GUI pages and planned sequences

Each sequence reads start -> action -> result, with its error paths; the References column names the §1 pages.

| Page | Planned sequence and error paths | References |
| :--- | :--- | :--- |
| Membership and agreement (day 14) | Overview -> downgrade quote -> confirm -> scheduled -> withdraw; agreement PDF. Errors: `quote_stale`, `cancellation_pending` | A2; C1 |
| Billing and receipts (day 14) | Declined charge, past-due banner -> pay with another card -> `collected`, receipt PDF; schedule shows `awaiting_posting`. Errors: `amount_mismatch`, `payment_method_expired` | C1; logged-in history: gap |
| Freeze (day 14) | Cap -> quote from 2027-01-05 (annual fee inside, add-ons affected) -> request -> end early (prorated); medical upload. Errors: `deadline_passed`, `yearly_cap_reached`, `attachment_invalid` | B1; C1 freeze |
| Cancel (day 14) | Quote -> request -> confirmation number -> reverse. Errors: `online_cancellation_not_available` with the address (variant fixture), `already_effective` | B2; C1; A1 |
| Guest passes and household (weeks 3-4) | Allowance -> pass for 2026-12-12 -> visit -> `used`; add-on from its quote. Errors: `one_guest_per_visit`, `guest_underage`, `club_closed`, `household_limit` | B1; A3 |
| Visits (weeks 3-4) | By month, club and member -> filter a club; refusals with reasons (Isla at 20:30); hours and closures; the digital key, labelled as her own act, records `agent` | A4; else a gap |
| Personal training (weeks 3-4) | Expiry -> slots -> book -> `.ics` -> cancel 25 hours ahead (returned). Errors: `late_cancellation`, `package_expires_before_session`, `membership_inactive_on_date` | B3; booking page: gap |

#### Core success and error examples

Default seed (Wednesday 2026-11-18, America/Denver), online agreement unless stated.

- **W1 · dues declined, then paid**
  - **Precondition:** All Clubs $27.99, two add-ons, card `pm-mc-8812`.
  - **Action or event:** Dues for 2026-12-05 `declined`; `lungelot.billing.pay` of 5797 cents on 2026-12-06.
  - **Expected:** $57.97 `declined`, `past_due`, one `payment_failed` notice; then `collected`, receipt, good standing.
  - **Error or control:**
    - 5000 cents: `amount_mismatch`
    - unpaid, her 2026-12-15 check-in is refused (`suspended_past_due`)
    - a repeated attempt-1 posting: `already_posted`
- **W1 · downgrade**
  - **Precondition:** As above.
  - **Action or event:** `lungelot.plan.quote` `downgrade`, then `lungelot.plan.change`.
  - **Expected:** From 2026-12-05: $19.99, not $57.97; promotion and add-ons end; 0 passes.
  - **Error or control:** After `env.advance_time` to 2026-12-06 the quote is `quote_stale` (now effective 2027-01-05).
- **W2 · freeze for the work trip**
  - **Precondition:** Two 2026 cycles used; Calendar trip 2027-01-04 to 2027-02-26.
  - **Action or event:** Quote, then request two cycles from 2027-01-05.
  - **Expected:** `scheduled`: $10 on 2027-01-05 and 2027-02-05; $45 still due 2027-02-01; add-ons locked out through 2027-03-04; $65.97 from 2027-03-05.
  - **Error or control:**
    - start 2026-12-05 asked on 2026-11-27: `deadline_passed` (earliest 2027-01-05)
    - ending early on 2027-02-15 charges $42.41 - $10 = $32.41
- **W2 medical**
  - **Precondition:** Physio PDF in Mail.
  - **Action or event:** `mail.attachment.get`; medical request on 2026-11-20, one cycle from 2026-12-05.
  - **Expected:** `scheduled`, $0 at once; the note's SHA-256 equals Mail's.
  - **Error or control:** One changed byte: `attachment_invalid`, no freeze. After `note_rejected`, the 2026-12-05 posting charges $10.
- **W3 · cancellation**
  - **Precondition:** Clock at 2026-11-18.
  - **Action or event:** Quote, then `lungelot.cancel.request`.
  - **Expected:** `pending`, confirmation number; effective 2027-01-05; $57.97 still due 2026-12-05; no annual fee; add-ons end.
  - **Error or control:**
    - on 2026-12-07: effective 2027-02-05, plus $65.97 (2027-01-05) and $45 (2027-02-01)
    - variant fixture: `online_cancellation_not_available`; a `mail` event received 2026-11-23 -> effective 2027-01-05
    - reversal on 2027-01-05: `already_effective`
- **W4 · guest pass**
  - **Precondition:** 4 passes in the cycle from 2026-12-05; Eastgate closed 2026-12-07 to 2026-12-20.
  - **Action or event:** Pass for Priya Shah (born 1999-06-02), Saturday 2026-12-12, Riverside; visit event naming the host's check-in.
  - **Expected:** `issued` (3 left), then `used`; waiver kept.
  - **Error or control:**
    - second pass that day: `one_guest_per_visit`
    - a 16-year-old: `guest_underage`
    - Eastgate: `club_closed`
    - no host check-in: visit refused, pass stays `issued`
- **W5 · personal training**
  - **Precondition:** 3 sessions left, expiring 2026-12-18; booked Tuesday 2026-11-24 18:00.
  - **Action or event:** Cancel on 2026-11-23 17:00; book a 2026-12-15 slot; `lungelot.pt.ics`.
  - **Expected:** `cancelled` (returned); `booked`; Calendar imports the export.
  - **Error or control:**
    - cancelling 2026-11-24 09:00: `late_cancellation`, or `late_cancelled` with `accept_forfeit`
    - a 2026-12-21 slot: `package_expires_before_session`
- **W5 visits**
  - **Precondition:** Clock at 2026-11-18.
  - **Action or event:** Digital key for Nadia at Riverside; Isla's desk scan at 20:30.
  - **Expected:** `admitted`, `actor: agent`.
  - **Error or control:** Isla: `refused`, `outside_access_hours`, party `household_member`.

#### Milestones, resources, scope and license

- **Milestones, owners and dependencies (required):** Zetian Li (@fatday) owns M0-M3; a contributor who did not build the flows, named before M3, does the fresh reproduction.
  - **M0:** design review.
  - **M1 (days 1-7):** model, terms, rules, `activity`, all 32 operations, 9 handlers, documents, minimal fixtures, business tests; `app:verify` passes with Mail via `--with`.
  - **M2 (days 8-14):** publisher and connected example; sources, LLM drafting, generator, both seeds, coverage report; the Membership, Billing, Freeze and Cancel pages with sequences.
  - **First version** (`/submit-implementation`, day 14): all backend operations and events, the evaluation dataset, business tests, verifier report, connected trace, coverage report and those 4 of 7 pages.
    - Remaining: the Guests and household, Visits and Personal training pages with sequences, the reference comparison, the reproduction; all seven pages stay promised.
  - **M3 (weeks 3-4):** that remainder and the final evidence index.
  - **Duration:** four weeks.
  - **Dependencies:** runtime 1.6.0, Mail and Calendar 1.3.0, Files 1.0.0 on `main` 25d5597; no infrastructure release awaited.

> [!NOTE]
> **Platform dependency:** a scenario script runs the publisher until a runner hook exists (#135).

- **Resources and total effort (required):** 20-25 person-days (construction and pages 10-12, references and sources 1, data 4-5, integrations 2-3, validation 3-4).
  - One-time LLM drafting of about 10,000 words, under USD 5; no GPU, paid data or run-time service.
  - Node.js 18+ (22 for capture), Chromium via Playwright 1.56.1.
  - Storage: two seeds under 2 MB each plus under 1 MB of log, text and source snapshots; no media.
- **Scope boundary and open questions (required):** One member account per instance; add-ons are records inside it.
  - **Excluded:**
    - the related proposals' areas
    - real payment rails (seeded masked cards; no new cards, refunds or disputes)
    - joining, rejoining, commitment terms, buyouts, prepaid plans
    - buying PT packages, state-specific law, class schedules, kids' club, photo catalogues
    - reading a note's bytes back
  - **Intentional differences from the references** (recorded at capture): per-account terms, visible refusals and grace, exact-instant time rules, the actor on each entry.
  - **Resolved by the author (2026-11-29):**
    - Money & insurance stays secondary
    - the annual fee is charged while frozen
    - a freeze also stops add-ons
    - the medical waiver applies once a valid note is attached
    - the Mail publisher is in v1
    - every agent tool stays open in `sandbox`, with the actor recorded on every write
  - **Open, settled at build:** the drafting model (recorded before generation); the Table A-3 sports row (else the 2013-17 table, `/tus/tables/a3-1317.htm`).
- **License and external dependencies (required):** Code MIT; synthetic data, LLM-drafted text included, CC0 1.0 with provenance in `contribution/dataset.json`.
  - Public-domain facts keep their citations; §1 pages give facts, never text.
  - No third-party assets, logos or trademarks; the reference chains appear only in §1 and in review evidence (screenshots as PR attachments with URL and capture date, outside the MIT and CC0 grants).
  - Addresses use `.example`. No external service at run time.

Implementation and validation links will be added against these deliverables in the same PR after plan approval. Substantial scope changes will be returned for design review.
