# Environment Track proposal

Proposed PR title: `[Environment Proposal] [Food & dining + Work & business] Nomnibus`

## 1. App and domains

- **Authors / GitHub handles (required):** Zetian Li ([@fatday](https://github.com/fatday)).
- **Reference app or website / URL (required):** Nomnibus, an independently branded synthetic workplace lunch program (an employer pays for a lunch that restaurants deliver to the office), seen from one employee's account. Workflow reference: Forkable, public pages only, read 2026-11-29: [A] https://forkable.com/office-lunch ; [B] https://forkable.com/help/customer ; [C] https://forkable.com/help/restaurant ; [D] https://forkable.com/forkable-vs-doordash/ ; [E] https://forkable.com/terms (v2.1.1, 2024-05-23); [F] the unofficial open-source client https://github.com/benfwalla/forkable (README "Order vs. Don't order, and suggested meals"; `confirm`, `dont-order`, `skip`); [G] https://www.g2.com/products/forkable/ (a review citing a 2 pm cutoff, from a search excerpt). No code, names, logos, menus, prices, screenshots or data of the reference are used, and it is named nowhere else here.
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** Work & business

### Domain names

Both are exact names from the [homepage](../../README.md#environment-domains).

- Work & business covers workflow 5, the employer's meal benefit.
- The company sets the subsidy type, amounts per office and team, overage, the cutoff and closure days, and it assigns her office and team.
- She works within these rules as within an expense policy.
- No payroll, HR or expense-report workflow is built.

## 2. What you plan to build

**✍️ Your answer (required):** Nomnibus is a resettable workplace lunch program seen from one employee's account: her employer pays for a lunch that restaurants deliver to her office each workday. Schedules of 2–4 restaurants per office day are published about a week ahead; an autopilot picks her meal for every scheduled day and must avoid her declared allergens; until the cutoff she can replace, confirm, skip or stop it; then it is ordered, the subsidy applied and any overage charged to her card. Allergens are derived from a shared ingredient table, never typed per dish. Restaurants, the company, couriers, the bank, support and the employee herself act through Infra events on the virtual clock, and every write records who acted (overlap check 2026-11-29).

Workflows 1–6 are the first version and acceptance baseline, each with its modify, cancel and error paths. Amounts are integer US cents; times are America/Chicago; rules not from [A]–[G] are invented (§4).

#### Shared model

- **Employee:** Iris Kowalski (`person-iris`, Data Platform team, home office Harbor). One employee per instance.
- **Offices:** two, one delivery window each: Harbor 11:45–12:15, Millworks 12:00–12:30 (the windows in [B]). Delivery only to offices [B].
- **Business days:** Monday–Friday minus company closures.
- **A day** (`day-YYYY-MM-DD`) holds:
  - its office and restaurants, and `cutoff_at` (fixed at publication)
  - autopilot on or off, and a skip flag
  - at most one selection (a main line plus up to two side, drink or dessert lines from the same restaurant) or one suggestion
- **Day status:** before the cutoff `auto`, `picked`, `suggested`, `skipped` or `no_eligible_dish`; after it `ordered` (`ord-YYYY-MM-DD`) or `not_ordered` with a reason.

#### W1 · Schedules, menus and allergens

- **What she sees:** the published schedules and menus; reads only.
- **Ingredients:** 180–240 base ingredients declare `contains` and `may_contain` from the FDA's nine major allergens (milk, egg, fish, crustacean shellfish, tree nuts, peanuts, wheat, soy, sesame) and flags (animal, meat or fish, gluten, spicy).
- **Restaurants:** each of 28 (rotating, 2–4 per office day) has a cuisine, a kitchen-wide may-contain list, components (sauces, dressings, sides of base ingredients) and 10–15 dishes with dated revisions.
- **Dish fields:** course, name, price, short description, full ingredient list, tags, optional calories, options with price deltas (protein swap, add, sauce on the side, extra portion). No photos.
- **Derivation rules:**
  - per configured line, contains = union over flattened ingredients
  - may-contain = that union plus the kitchen-wide list, minus contains
  - sauce on the side changes nothing
  - a tag drops when an option breaks it
- **Rules:** `validateSeed` and the menu event reject unknown codes and imported `declared_allergens` (cross-check only, never stored) differing from the derived set (`allergen_mismatch`).
- **Tag checks:** they reject tags contradicting flags (`tag_mismatch`):
  - `vegan` with animal, `vegetarian` with meat or fish
  - `gluten_free` with gluten or contains wheat, `dairy_free` with contains milk
  - `spicy` without a spicy ingredient
  - `low_carb` and `high_protein` are unchecked
- **Errors:** `not_found`, `not_published`, `invalid_options`.

#### W2 · Picking and the cutoff

- **Actions before `cutoff_at`:**
  - pick (`nomnibus.days.pick`), replacing any selection or suggestion; on an autopilot-off day this also confirms [F]
  - confirm the suggestion (`nomnibus.days.confirm`)
  - move the day to the other office (`nomnibus.days.set_office`): a selection not served there is dropped and the autopilot rule reapplies
- **Modify / cancel:** cancel by skipping (W4) or autopilot off (W3).
- **Flags:** picks failing W3's allergen, diet or dislike tests are accepted and flagged (`profile_conflicts`).
- **Cutoff:** 15:00 on the previous business day, a company setting ([C]: 3:00 pm the day before; [G]: 2 pm), stored per day, inclusive.
- **What happens at the cutoff:** nothing fires; reads show the outcome as of `cutoff_at`, and the first write or event after it stores it.
  - The selection is ordered under the dish revisions and policy version in force on the delivery date.
  - Credit applies first; overage goes to the default card (`charged`, or `declined` with an amount due if it has expired).
- **Not ordered:** skipped, autopilot off unconfirmed, nothing eligible, or above the subsidy without overage.
- **Errors:** `day_locked`, `not_on_menu`, `dish_unavailable`, `invalid_lines`, `invalid_options`, `day_skipped`, `nothing_to_confirm`, `not_published`, `same_office`, `over_budget`, `payment_required`.

#### W3 · Autopilot

- **Defaults:** on by default; off on her standing weekdays (Fridays).
- **Actions:** `nomnibus.days.set_autopilot` switches one day.
  - Off: the selection becomes a "don't order" suggestion [F].
  - On: a still-eligible suggestion becomes the pick, else it picks.
- **Eligible dish:** a main on that day's menu at that office, with:
  - no declared allergen in contains or may-contain (may-contain counts as unsafe for every declared allergen except one she has set from `strict`, the default, to contains-only)
  - her diet tags, no disliked ingredient or tag, not rated 1–2 by her
- **Cap:** the day's per-meal subsidy or, weekly, the allowance left after earlier days' selections divided by the week's remaining unskipped days (floored to the cent), plus her overage tolerance (default $0; $0 while an amount is due).
- **Score:**
  - +3 per liked tag, +2 liked cuisine
  - +4/+2/0/−1 for her best rating 5/4/none/3
  - −3 if eaten in the last 10 business days, −1 for the previous business day's restaurant
  - ties by SHA-256 of seed, date, dish ID
- **When it runs:** at publication, when a selection or suggestion becomes unavailable (cancellation, removal, office move), on unskip, and when switched on without an eligible suggestion.
- **When it does not run:** never because her profile, prices, ingredients or budget changed; these show as flags (`profile_conflicts`, `over_allowance`) in reads and on the Week page.
- **New allergen:** every pick made after the change uses the new profile.
  - Selections and suggestions made before it are not changed automatically but flagged `profile_conflicts`.
  - She or her agent must replace them before the cutoff (an unreplaced selection is ordered).
- **Autopilot-off days:** order nothing unless confirmed [F].
- **Modify / cancel:** modify = pick or set_autopilot; cancel = autopilot off.
- **Errors:** `day_locked`, `nothing_to_confirm`.

#### W4 · Skipping

- **Actions:** out-of-office, travel and work-from-home days are skipped by hand (`nomnibus.days.skip`, optional note); Nomnibus reads no calendar.
- **Effect:** a skipped day orders nothing and shows no suggestion; its earlier selection stays in history.
- **Modify / cancel:** `nomnibus.days.unskip` before the cutoff reapplies the autopilot rule.
- **Errors:** `day_locked`, `company_closed` (checked before `not_published`), `not_published`, `already_skipped`, `not_skipped`.

#### W5 · Company budget and payment

- **Policy versions:** start on a Monday and set the subsidy type, amount rules, `overage_allowed`, cutoff setting, closure days and her office and team.
- **Subsidy types:**
  - `per_meal` covers the whole order (every line with its options) up to the amount
  - `per_week` is a Monday–Sunday allowance fixed at each cutoff in date order as min(order total, allowance minus subsidies already fixed)
- **Amount rules:** match most specific first (team and office, team, office, default), using the delivery office for per meal and the home office for per week.
- **What she sees:** orders show total, subsidy, credit and personal charge; open days show projections.
- **Overage:** charged at the cutoff to the default card (1–3 masked synthetic cards).
- **Declined charge** (event): becomes an amount due.
  - Meanwhile a pick or confirm adding a personal charge is refused (`payment_required`).
  - `nomnibus.payment.set_default` and `nomnibus.payment.pay_due` settle it.
  - Report credits pay before the card.
- **Modify / cancel:** modify = set_default; cancel: not applicable (no payment rails).
- **Errors:** `over_budget`, `payment_required`, `card_expired`, `nothing_due`, `not_found`.

#### W6 · Delivery and after

- **States:** `ordered` → (`out_for_delivery`) → `delivered`, `late` after the window; `delayed` updates the ETA.
- **Restaurant cancels a day or dishes** (event):
  - before the cutoff, affected auto picks and suggestions are re-selected and an affected pick of hers is dropped (autopilot rule again)
  - after it, each affected order is `replaced` (an autopilot pick from the day's other restaurants within its subsidy; her charge refunded) or `cancelled` (charge refunded, subsidy released)
  - the event says which, or `cancelled` when nothing eligible remains; one `meal_changed` notice per day
- **Reports** (`nomnibus.orders.report`): from delivery to 17:00 on the next business day, per line, once, `missing` or `wrong_item`, asking `remake` (until 12:45 on the delivery day [B]), `refund` or `credit`.
- **Report decisions** (event): `remade`, `refunded`, `credited` or `declined`.
  - `refunded`: up to the lines' total; her card gets at most the order's personal charge, the rest returns to the company.
  - `credited`: up to the lines' total.
- **Ratings** (`nomnibus.ratings.set`): 1–5 per delivered line within 14 days; a new one replaces the old (history kept) and feeds the autopilot.
- **Errors:** `not_delivered`, `report_window_closed`, `remake_too_late`, `already_reported`, `invalid_lines`, `rating_window_closed`, `invalid_rating`.

**Who acted, and her own decisions**

- All tools stay open in both shipped policy profiles.
- Every write and history entry stores its actor:
  - `agent`: an Agent-connection call, MCP or Web Host page, with `request_id`
  - `employee`: `nomnibus.employee.acted`, with `event_id`
  - `system`: autopilot, cutoff, replacement, with the triggering ID
  - the event's party: `restaurant`, `company`, `courier`, `bank`, `support`
- Pages show only "you", "autopilot" or the party; graders read actors from `env.snapshot`.
- **Her decisions by design,** which tasks can check the agent did not take without her say-so:
  - adding, removing or relaxing an allergen or diet restriction
  - any pick or confirm adding or raising a personal charge
  - choosing the default card and paying an amount due
  - reports and ratings
- The App records them and never blocks them; a task wanting a hard barrier drops the tools from its policy.

**Value for personal-agent tasks** (illustrations, not Task submissions)

- After a new sesame diagnosis, Thursday's auto pick stays a grain bowl whose sesame is only in its dressing's ingredients, so the agent replaces it before the cutoff and warns her about today's locked order.
- A Calendar off-site means skipping days; a planning day at the other office means moving lunch.
- Her Monday–Thursday choices decide whether confirming Friday costs her.
- A cancellation's replacement must still fit her allergies.
- A declined charge blocks overage until she picks a card.

**Related** (boundaries, checked 2026-11-29; no other open Environment proposal is a workplace meal program)

- #290 TablePlan quotes one package for a headcount, without per-person choices.
- #111 Plateway delivers to any address, as soon as possible or scheduled, with restaurant-declared allergens and personal payment.
  - Nomnibus serves only offices on a published schedule, with an autopilot, derived allergens and an employer subsidy.
  - Task #79 uses Plateway.
- #196 Platewright plans household meals and sells nothing.
- #195 Bellnote's school lunch account has no pre-ordering.
- #183 Payleaf covers pay, leave and benefits.

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 and Calendar 1.3.0, both optional; Contacts, Messages, Notes, Files, Tasks: none.
  - **Mail**, workflows 1, 3, 5 and 6: send-only notices to `mail.receive_notification` in six kinds (`week_published`, `meal_changed`, `order_delayed`, `payment_declined`, `report_decided`, `policy_changed`).
  - Checked at `main` 25d5597: declaration `channel.email`, wire `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`, `content.asset_ids` empty.
  - **Calendar**, workflows 2 (office move) and 4, agent side only (Calendar has no messaging receiver).
  - The agent reads out-of-office, travel and off-site events with `calendar.list` or `calendar.freebusy`, then calls `nomnibus.days.skip` or `nomnibus.days.set_office`.
  - Neither is required.
- **Other apps and websites (required):** None in the first version.
  - **Future, not delivered:** alerts on #191's `channel.push` once merged; charges shown in a card App such as #182.

#### Connections by workflow

- **W1, W3, W5, W6:** notices reach her inbox through Mail 1.3.0 (optional; six notice kinds).
- **W2 (office move), W4:** her Calendar tells the agent which days to skip or move, through Calendar 1.3.0 (optional, agent side).

### Integration details

- **Operations and access (required):** 22 Agent MCP operations named `nomnibus.<area>.<verb>`, `read_only` declared in `tools.json`, targets passed as `id` for per-tool `ids` constraints.
  - **Reads (11, each with `as_of`):**
    - `nomnibus.account.get`, `nomnibus.week.get`
    - `nomnibus.menu.get` (a day's dishes; filters: tag, price, and allergen-free, which also drops may-contain)
    - `nomnibus.dishes.get` (description, flattened ingredients, tags, allergens and calories for given options, her conflicts and ratings)
    - `nomnibus.orders.list|get` (lines, subsidy, credit, personal charge, charge, delivery, reports, history)
    - `nomnibus.budget.get` (policy; fixed, projected and remaining allowance; charges; credit; amount due)
    - `nomnibus.profile.get`, `nomnibus.ratings.list`, `nomnibus.reports.list`, `nomnibus.notices.list`
  - **Writes (11):**
    - `nomnibus.days.pick|confirm|set_autopilot|skip|unskip|set_office`
    - `nomnibus.profile.update`, `nomnibus.orders.report`, `nomnibus.ratings.set`
    - `nomnibus.payment.set_default|pay_due`
  - **Policies:** `fixtures/policies.json`: `scenario` and `sandbox` both allow all 22; tasks narrow them.
  - **GUI:** agent pages are App-owned `gui/index.html` and `gui/src/app.js`, declared via the optional `pale.web` extension in `contribution/gui.json` (audience agent and user).
    - Served by `runtime/web/server.cjs` over the Agent MCP connection under the same policy, as in `apps/notes`.
    - `gui/src/view.js` is a reviewer renderer, not the agent's interface; the model computer-use adapter is a platform component.
  - **Infra-only, never on Agent connections:** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, the host's `env.advance_time`.
- **State and lifecycle (required):** three kinds of state, one employee per instance.
  - **App state:** ingredients, components, restaurants, dish revisions, offices, windows, schedules, company calendar, policy versions.
  - **Account state:** employee with office and team history, profile with history, days, selections, suggestions, orders, charges, cards, credit, amount due, reports, ratings, notices, actors.
  - **Run state:** Core receipts, audit, event log.
  - A task loads its own employee, catalog and history (every record type) with `env.load_seed`, or a slice of the delivered dataset.
  - **No clock, nothing runs on its own:** locks, orders, charges, projections, allocation, windows, late flags and policy versions are pure functions of stored fields and `ctx.virtual_now`.
    - Reads compute them; each write or event first stores the transitions due by its time, in date order.
  - Day, order and line IDs derive from the date; others are sequential.
  - `validateSeed` (rerun by Core on every state) rejects:
    - duplicate IDs, dangling references, allergen or tag mismatches
    - a selection off its day's menu, two orders on one day, totals unequal to their lines
    - subsidies above their policy or the week's allowance, refunds or credits above their limits
    - history after the clock (schedules, menus and policies may lie ahead)
  - **Missing data:** no calories shows "not available"; an ingredient without allergen data cannot load, so no dish looks allergen-free by omission; an unpublished day is `not_published`.
  - **Writes** carry `request_id` and `expected_version`: a repeated `request_id` returns the stored receipt with no second effect; a stale version is rejected.
  - Reads change nothing; a refused write changes no business data and Core audits the denial.
  - Graders join actor IDs (`request_id`, `event_id`) with Core receipts, audit and the agent trace, taking `env.snapshot` before reset.
  - **Reset** restores this instance's seed, clock and baseline (`reset_scope: app_instance`), byte-identical after a round-trip; Mail and Calendar records already made stay.
- **Events and notifications (required):** Infra applies eight events with `env.apply_event` (table below); the handler reads `at` as now; scenarios decide when.
  - A rejected event changes neither data nor clock; nothing fires when `env.advance_time` moves the clock.
  - Each notice is an App record (`nomnibus.notices.list`) built from public tool views with a deep link.
  - **Publisher:** when Mail is enabled, the host-run `src/publisher.cjs` runs after the event with a trusted Agent connection and Messaging (`runtime/messaging/service.cjs --config apps/nomnibus/examples/router.json --publisher nomnibus`).
  - It reads the committed notice, builds the CloudEvents envelope and calls `router.publish`; the receipt returns to that caller.
  - Nomnibus never observes delivery or stores a notice status.
  - A rejected delivery leaves no Mail record and Nomnibus unchanged; an unknown acknowledgement halts the run; nothing retries (no outbox) or rolls back.
  - `messaging.receives` is empty.
  - **Platform dependency:** no platform hook runs the publisher yet, so until the Task runner can (issue #135) scenario scripts and the connected example call it.
- **Shared data and dependencies (required):** stable IDs for the person (run binding `person_id`), the account and every record.
  - No media: empty asset bundle (0 of 64, 0 of 1 MiB).
  - The package runs with only the shared runtime and its fixtures: `app.json.dependencies` is empty.
  - Mail and Calendar are optional run-assembly Apps; no external service at run time.

#### Accepted events

| Event | Effect on business state | Rejected when |
| :--- | :--- | :--- |
| `nomnibus.schedule.published` | Stores an office's week; for her office creates the days with `cutoff_at`, applies standing weekdays, runs the autopilot in date order; `week_published` notice. | `duplicate_schedule`, `unknown_restaurant`, `company_closed`, `restaurant_count` (not 2–4), `week_started` |
| `nomnibus.restaurant.cancelled` | W6 rules for the day or the listed dishes; `locked_orders` is `replace` or `cancel`. | `not_scheduled`, `already_cancelled`, `already_delivered` |
| `nomnibus.menu.changed` | Revises, adds or removes a dish from `effective_date`; a removal acts as a cancellation, other changes only flag selections; locked orders keep their revision. | `allergen_mismatch`, `tag_mismatch`, `unknown_ingredient`, `not_future`, `not_found` |
| `nomnibus.order.status` | `out_for_delivery` (ETA); `delayed` (new ETA, `order_delayed` notice); `delivered` (from `ordered` or `out_for_delivery`, at `at`, `late` after the window; opens report and rating windows). | `not_ordered`, `invalid_transition`, `order_cancelled` |
| `nomnibus.company.policy_changed` | A version from `effective_from` (a Monday); `policy_changed` notice. Details below the table. | `invalid_policy`, `effective_in_past` (a later day is locked), `unknown_office` |
| `nomnibus.payment.declined` | The bank declines a charge: `declined`, amount due rises; `payment_declined` notice. | `not_found`, `already_declined`, `refunded` |
| `nomnibus.report.decided` | Support decides within the W6 limits; `report_decided` notice. | `not_pending`, `amount_too_high` |
| `nomnibus.employee.acted` | One of her own writes from her phone, under the tool's rules, actor `employee`. | the tool's codes |

**`nomnibus.company.policy_changed` in detail**

- Subsidy, overage and dish figures follow the delivery date, fixed at the cutoff.
- A cutoff setting applies to weeks published later.
- Closures cancel those days with refunds.
- An office or team change re-applies the autopilot rule where a selection is not served.
- Open days are re-projected.

<details><summary>Event examples (8)</summary>

Each example has the shape `{event_id, at, operation, payload}`.

```jsonc
// nomnibus.schedule.published
{
  "event_id": "evt-7101",
  "at": "2026-12-15T12:00:00-06:00",
  "operation": "nomnibus.schedule.published",
  "payload": {
    "schedule_id": "sch-2026-12-21-harbor",
    "office_id": "off-harbor",
    "week_start": "2026-12-21",
    "days": [
      {
        "date": "2026-12-21",
        "restaurant_ids": ["rst-sumaccia", "rst-phonetta", "rst-curryvane"]
      },
      {
        "date": "2026-12-22",
        "restaurant_ids": ["rst-grainwhistle", "rst-curryvane"]
      },
      {
        "date": "2026-12-23",
        "restaurant_ids": ["rst-phonetta", "rst-sumaccia"]
      }
    ]
  }
}

// nomnibus.restaurant.cancelled
{
  "event_id": "evt-7102",
  "at": "2026-12-02T10:20:00-06:00",
  "operation": "nomnibus.restaurant.cancelled",
  "payload": {
    "restaurant_id": "rst-grainwhistle",
    "office_id": "off-harbor",
    "date": "2026-12-03",
    "locked_orders": "replace",
    "reason": "kitchen_closed"
  }
}

// nomnibus.menu.changed
{
  "event_id": "evt-7103",
  "at": "2026-12-02T16:00:00-06:00",
  "operation": "nomnibus.menu.changed",
  "payload": {
    "restaurant_id": "rst-sumaccia",
    "effective_date": "2026-12-09",
    "changes": [
      {
        "kind": "revise",
        "dish_id": "dsh-sumaccia-04",
        "price_cents": 1425,
        "add_components": ["cmp-sumaccia-tahini"]
      }
    ]
  }
}

// nomnibus.order.status
{
  "event_id": "evt-7104",
  "at": "2026-12-02T12:41:00-06:00",
  "operation": "nomnibus.order.status",
  "payload": {
    "order_id": "ord-2026-12-02",
    "kind": "delivered"
  }
}

// nomnibus.company.policy_changed
{
  "event_id": "evt-7105",
  "at": "2026-12-07T09:00:00-06:00",
  "operation": "nomnibus.company.policy_changed",
  "payload": {
    "policy_id": "pol-0004",
    "effective_from": "2026-12-14",
    "subsidy": {
      "type": "per_week",
      "rules": [
        {"team_id": "team-data", "amount_cents": 6500},
        {"team_id": "team-sales", "amount_cents": 7500}
      ]
    },
    "overage_allowed": true
  }
}

// nomnibus.payment.declined
{
  "event_id": "evt-7106",
  "at": "2026-12-03T06:05:00-06:00",
  "operation": "nomnibus.payment.declined",
  "payload": {
    "charge_id": "chg-0057",
    "reason": "card_declined"
  }
}

// nomnibus.report.decided
{
  "event_id": "evt-7107",
  "at": "2026-12-02T15:30:00-06:00",
  "operation": "nomnibus.report.decided",
  "payload": {
    "report_id": "rpt-0013",
    "decision": "credited",
    "credit_cents": 1475,
    "note": "Wrong dish delivered."
  }
}

// nomnibus.employee.acted
{
  "event_id": "evt-7108",
  "at": "2026-12-02T11:05:00-06:00",
  "operation": "nomnibus.employee.acted",
  "payload": {
    "action": "skip",
    "args": {"id": "day-2026-12-08"}
  }
}
```

</details>

#### Notices to Mail

The `meal_changed` notice from `evt-7102` as the full CloudEvents envelope routed to `mail.receive_notification`; `recipient` is a logical person reference Infra binds to her Mail account.

Checked on 2026-11-29 with `runtime/contracts/schema-validator.cjs` against Mail 1.3.0's `schemas/router-message.schema.json` and `schemas/email-payload.schema.json`:

- both pass
- both fail without `recipient` or with an asset ID

```json
{
  "specversion": "1.0",
  "id": "nomnibus-notice-ntc-0613",
  "source": "urn:pale:app:nomnibus:account:acct-iris",
  "type": "org.pale.mail.notification.v1",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "time": "2026-12-02T10:20:00-06:00",
  "subject": "ntc-0613",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-iris"
    },
    "source_object": {
      "app_id": "nomnibus",
      "account_id": "acct-iris",
      "object_type": "notice",
      "object_id": "ntc-0613"
    },
    "content": {
      "title": "Thursday's lunch changed: Grainwhistle cancelled",
      "body": {
        "format": "text/plain",
        "text": "Grainwhistle cancelled its Harbor office deliveries for Thursday, December 3, 2026. Autopilot replaced your Harvest grain bowl ($13.25) with Chana masala bowl ($12.75) from Curryvane.\n\nYou can change or skip Thursday's lunch until Wednesday, December 2 at 3:00 PM CST. Open Week in Nomnibus to review it."
      },
      "asset_ids": [],
      "deep_link": {
        "app_id": "nomnibus",
        "route_id": "week",
        "object_id": "day-2026-12-03"
      }
    },
    "extensions": []
  }
}
```

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | `apps/nomnibus/` on runtime 1.6.0 and Core API 1.2.0 (`main` 25d5597): 22 operations, 8 handlers, 5 pages | Each workflow runs end to end through MCP and pages on one state, with every §2 error a page can trigger | 11–13 |
| Data and image collection | No crawling, accounts or personal data; [A]–[D] and [F] captured by hand as PR attachments; FDA, USDA, BLS facts only | `contribution/dataset.json` and `evidence/README.md` list each source, licence, date, hash | 1.5 |
| Synthetic data and assets | One dataset, 2025-01-01..2026-12-31, America/Chicago, clock `2026-12-02T09:00:00-06:00` (Wednesday) | `scripts/coverage-report.cjs` over source data and each seed; schema, `validateSeed`, allergen re-derivation | 5–6 |
| App integrations | `messaging.publishes` for `channel.email` against Mail 1.3.0; Calendar through the agent's calls | `examples/connected.cjs` runs real MCP processes and writes `evidence/connected-trace.json` | 2–2.5 |
| Validation and reset | Business tests, `app:verify`, permissions, reset round-trip, GUI sequences, fresh reproduction | Versions, commands, reports and `evidence/README.md` in this PR | 4–5 |

#### Work breakdown details

- **Web / app construction**
  - **Planned work:** model, schemas, `validateSeed`, derivation, 22 operations, 8 handlers.
  - Cutoff storage, autopilot, budget engine (per meal and per week, allocation, credit, amount due), report and rating rules.
  - Notice builders and publisher, and the five pages below for the public business Web Host (`pale.web`); engines shared with the generator.
  - **Reused:** shared runtime, Web Host client primitives, contract builder.
  - **Check:** `tools.json` declares `read_only`.
  - Per page, an ordered start → action → result sequence with error paths, tied to the record and version read over Infra, a reload and an independent event (an event during an open form shows a conflict).
- **Data and image collection**
  - **Planned work:** no crawling of the reference, accounts or personal data; a person captures [A]–[D] and [F] (URL, date, workflow) as PR attachments.
  - Real public facts, facts only, licences checked 2026-11-29, listed under Data sources below.
  - No public source holds an employee's orders, so all her records are synthetic.
  - **Check:** `contribution/dataset.json` and `evidence/README.md` give each source's URL, licence, retrieval date and file hash (taken at download) and the records it informs.
  - Ingredients keep FDC IDs; no third-party text or media.
- **Synthetic data and assets**
  - **Planned work, volumes:**
    - App data: 2 offices; 28 restaurants, 330–380 dishes, 60–90 components, 180–240 ingredients
    - schedules for all 503 business days per office (19 closures excluded), about 208 publications
    - 40–70 menu changes (price steps following the index; 3–5 adding sesame or tree nuts to a component)
    - 10–16 cancellations (4–6 after the cutoff)
  - **Policies:**
    - per meal $15.00 ($16.50 at Millworks, no overage) from 2024-12-30,
    - per meal $16.00 ($17.50 at Millworks, overage allowed) from 2025-07-07,
    - per week $70.00 for Data Platform ($80.00 Sales, overage allowed) from 2026-01-05,
    - a fourth (per week $65.00, $75.00 Sales) staged for 2026-12-14
  - **Iris to the clock (485 business days):**
    - 300–340 orders (about 60% autopilot, 30% her picks, 10% confirmed suggestions)
    - 110–150 skips, 25–40 unconfirmed suggestions, 8–14 Millworks days
    - 150–220 ratings, 8–12 reports with every decision, 20–35 delays
    - 2 declines (settled before the clock), 2 cards (one expired 2026-09)
    - 5–8 profile changes, 450–650 notices
  - **Generation:** `scripts/generate-dataset.cjs` (fixed seed) simulates each day with the App's engines.
    - Absolute prices are invented, only their monthly trend follows the index (2025-10 interpolated, labelled).
    - Dish names, descriptions and component recipes are drafted once by a hosted LLM from the ingredient table and FNDDS templates (model ID, date, prompt hashes recorded); names are coined and web-checked.
    - Decisive records are hand-written: 3–5 dishes whose allergen sits only in a component, the cancellations, policies and declines around the clock, a late delivery with its report.
  - **Slices and fixtures:**
    - `scripts/slice-seed.cjs --clock <instant>` writes a seed valid at that clock plus later records as an ordered event schedule.
    - The default seed holds the published week of December 7–11; `examples/schedule.json` holds later publications, menu changes and deliveries.
    - `fixtures/minimal.json` is a one-week smoke fixture under 100 KB.
  - **Check:**
    - `scripts/coverage-report.cjs` over the source data and each seed with its schedule (America/Chicago): counts per month and record type, distinct dates per type, global deduplicated count, earliest and latest dates, gaps (closures expected empty)
    - **Date fields:** day `date`, `published_at`, selection and skip `set_at`, order `date`, charge `at`, `delivered_at`, `rated_at`, `submitted_at`, `decided_at`, notice `created_at`, `effective_date`, `effective_from`
    - **Provenance:** ingredient records mixed (real kcal and FDC IDs, flags by rule), the index real, all else synthetic
    - Schema and `validateSeed` on the default seed and slices at 2025-03-10, 2025-11-03, 2026-03-09, 2026-09-14
    - Allergens re-derived for every dish; descriptions scanned for contradictions with ingredients (an ingredient named but absent, a broken free-from or diet claim); prices recomputed
    - A human read-through of the storyline and a 10% dish sample in `dataset.json`; seed under 4 MB, load time measured
- **App integrations**
  - **Planned work:** `messaging.publishes` for `channel.email` against Mail 1.3.0 (`schemas/router-message.schema.json` generated byte-identical by `node runtime/build-contracts.cjs`).
  - Notices and publisher as in §3; Calendar only through the agent's calls.
  - **Check:** `examples/connected.cjs` runs real MCP processes (Nomnibus, Mail 1.3.0, Calendar 1.3.0).
    - Messaging runs as a publishing process from `examples/router.json` with one grant from `nomnibus` to `mail-iris` on `channel.email`; clocks synced with `env.advance_time`.
    - It writes `evidence/connected-trace.json`.
  - **Trace (1):** `evt-7102`, then `evt-7104`, the agent's `wrong_item` report and `evt-7107` applied, the publisher run after each notice.
    - Both notices are committed in Mail with receipt and record IDs; Nomnibus is byte-identical across publishing.
  - **Trace (2):** the agent reads the seeded off-site with `calendar.list` and skips December 8–9,
    - The Calendar event ID and version are read sitting beside the two skips (actor `agent`).
    - A skip after the cutoff is refused, both Apps unchanged.
  - **Trace (3):** without the grant, `recipient_not_authorized`, both Apps unchanged; a replay returns `duplicate: true`.
  - Commit, delivery and business confirmation (none: notices are informational) reported separately; every notice kind validates against Mail's schemas in business tests.
- **Validation and reset**
  - **Planned work, business tests:** one success and one refusal per example row and per event type.
    - Derivation through swaps, adds, components and kitchen-wide lists.
    - Autopilot eligibility (may-contain excluded), cap and score.
    - An added allergen: earlier selections flagged but unchanged, later picks avoiding it.
    - Cutoffs across `env.advance_time` (inclusive 15:00, Monday cutoffs before closures, 2025-11-02, 2026-03-08).
    - Per meal (whole order) and per week with allocation.
    - Replacement and cancellation on both sides of the cutoff; report and rating windows; actors on every write.
  - **Public runtime:** `npm run app:verify -- --app apps/nomnibus --with examples/apps/mail --output .artifacts/nomnibus.json`.
  - Permissions: no `env.*` for the Agent, a removed tool hidden, `ids` constraints.
  - The default seed and two slices through real Core; a reset round-trip; the connected example.
  - GUI sequences by `evidence/capture.cjs` (headless Chromium via Playwright 1.56.1, Node 22) with Infra snapshot checks; the coverage report.
  - A fresh-environment reproduction by a contributor who did not build the flows.
  - **Check:** after implementation, versions, commands, reports and `evidence/README.md` per `docs/submission-evidence.md` in this PR.
    - A reference interaction (the §2 sesame and off-site cases, leaving Friday and the card to her) passes; a no-op leaves the seed unchanged.
    - Wrong interactions show in state (an allergen removed or overage confirmed with actor `agent`, a sesame dish ordered Thursday).
    - **Manual:** realism and the reference comparison.

#### Data sources

- Real public facts, facts only, licences checked 2026-11-29.
- No public source holds an employee's orders, so all her records are synthetic.

| Source | Terms | Facts used |
| :--- | :--- | :--- |
| FDA food allergies, https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies, | Public domain; current as of 2026-03-11 | The nine allergens, setting ingredient flags by rule |
| USDA FoodData Central, https://fdc.nal.usda.gov/api-guide/ | "public domain … CC0 1.0" | FNDDS 2021–2023 ingredient tables as templates for 40–60 lunch dishes, and kcal per 100 g |
| BLS index, food away from home (CUSR0000SEFV), https://fred.stlouisfed.org/series/CUSR0000SEFV, | "Public Domain: Citation Requested"; read 2026-11-29 | 375.532 (2025-01) to 400.850 (2026-10, updated 2026-11-10); 2025-10 missing in the source |

- **FNDDS:** ingredient codes and edible-portion gram weights per its "Contents of Datasets"; layout confirmed at download.
- **BLS:** the 2026-10 value, published 2026-11-10, is the real November 2026 anchor.

#### GUI pages, reference sources and planned sequences

[A]–[G] are the §1 pages; states without a public screenshot (budget breakdown, per-day autopilot switch, report decisions) are recorded gaps compared by rule text; [F] is compared as CLI text.

| Page | Planned sequence (start → action → result) and error path | Sources |
| :--- | :--- | :--- |
| Week | Days with restaurants, cutoff, status, flags, allowance → confirm Friday → skip a day → move a day to Millworks; after the cutoff: `day_locked` | A, D, F |
| Menu and dish | Filtered menu → description, ingredients with components, contains, may-contain, options → a swap updates allergens → pick; two mains: `invalid_lines` | A, C |
| Orders and budget | History (subsidy, credit, personal charge) → order window, ETA, delivery → week allowance → default card, pay due; `card_expired` | B |
| Profile | Allergens (strict or contains-only), diets, likes, dislikes, autopilot weekdays, tolerance → add sesame → Week flags existing picks, none changed | A |
| Ratings and reports | Delivered lines → rate → report a missing line → decision; `remake_too_late` | B |

#### Core success and error examples

Each example starts from the default seed (Wednesday 2026-12-02 09:00 CST; per week $70.00; Iris: tree nuts `strict`, dislikes cilantro, likes spicy and high-protein, autopilot off on Fridays).

- **W1**
  - **Precondition:** Thursday at Harbor: Grainwhistle, Curryvane, Sumaccia.
  - **Action or event:** `nomnibus.dishes.get` Harvest grain bowl ($13.25), then with the farro → quinoa swap.
  - **Expected outcome:** contains sesame, soy, wheat (sesame only from toasted sesame oil in the miso-ginger dressing); with the swap, sesame and soy.
  - **Error or control:** a seed dish declaring only soy: `allergen_mismatch`; a `vegan` dish with honey: `tag_mismatch`.
- **W2**
  - **Precondition:** Thursday auto pick: Harvest grain bowl; cutoff Wednesday 15:00.
  - **Action or event:** 10:00 `nomnibus.days.pick` Chana masala bowl ($12.75).
  - **Expected outcome:** `picked` (actor `agent`), projected subsidy $12.75; the first event after 15:00 stores `ord-2026-12-03` (subsidy $12.75, personal $0).
  - **Error or control:** at 15:00:00 `day_locked`; a Wednesday dish `not_on_menu`; two mains `invalid_lines`.
- **W3**
  - **Precondition:** week of December 7–11 published Tuesday 12:00 (cap at publication $14.00).
  - **Action or event:** `nomnibus.week.get`; `nomnibus.days.set_autopilot` Monday off, then on.
  - **Expected outcome:** Monday–Thursday `auto` (Monday: Spicy chicken shawarma plate, $13.90), Friday `suggested`; off gives "don't order", on `auto` again.
  - **Error or control:** `confirm` Monday: `nothing_to_confirm`.
  - **Allergen control:** adding sesame keeps December 3's pick, flagged `profile_conflicts: ["sesame"]`; `evt-7102` then re-selects December 3 under the new profile to the Chana masala bowl (cap $13.25) with the notice above.
- **W4**
  - **Precondition:** Calendar off-site December 8 08:00 to December 9 17:00.
  - **Action or event:** `nomnibus.days.skip` December 8 and 9.
  - **Expected outcome:** both `skipped`; projections cover three days.
  - **Error or control:** December 2: `day_locked`; December 24: `company_closed`; unskipping December 9 runs the autopilot.
- **W5**
  - **Precondition:** Monday–Wednesday fixed $13.50, $15.25, $14.75; Thursday projected $13.25; Friday suggests $15.50.
  - **Action or event:** `nomnibus.budget.get`; she confirms Friday via `nomnibus.employee.acted` (her decision).
  - **Expected outcome:** $13.25 left; Friday subsidy $13.25, personal $2.25 (flagged `over_allowance` before); actor `employee`.
  - **Error or control:** the same confirm by tool records actor `agent`.
  - **Declined charge control:** after `evt-7106` declines `chg-0057` ($2.40), confirm gives `payment_required`; `set_default` to the expired card gives `card_expired`; `pay_due` on the valid card charges $2.40.
- **W6**
  - **Precondition:** `ord-2026-12-02`: Lemongrass chicken vermicelli (Phonetta), $14.75, window 11:45–12:15.
  - **Action or event:** `evt-7104` at 12:41; 13:05 `wrong_item` report asking credit; `evt-7107`.
  - **Expected outcome:** `delivered`, `late`; report `submitted` → `credited`; $14.75 credit pays the next personal charge.
  - **Error or control:** `remake` at 13:05: `remake_too_late`; second report: `already_reported`; after Thursday 17:00: `report_window_closed`; 6 stars: `invalid_rating`.

#### Milestones, resources, scope and license

- **Milestones, owners and dependencies (required):** Zetian Li (@fatday) owns M0–M3; a contributor who did not build the flows does the fresh reproduction (named before M3).
  - **M0:** design review.
  - **M1** (days 1–7 after approval): model, schemas, `validateSeed`, derivation, all 22 operations and 8 handlers, autopilot, cutoff and budget engines, minimal fixture, business tests, `app:verify` with Mail.
  - **M2** (days 8–14): generator, dataset, slicer and coverage report; notices and publisher; the connected example; the Week, Menu and dish, and Orders and budget pages.
  - **First version**, submitted with `/submit-implementation` within 14 calendar days of approval: every backend operation and event, the evaluation dataset and the tests plus those three pages (about half the GUI); it lists what remains.
  - **M3** (weeks 3–4): the Profile and Ratings and reports pages, GUI sequences with the reference comparison, the evidence index and a fresh reproduction by a contributor who did not build the flows (named before M3).
  - **Duration** 4 weeks.
  - **Dependencies:** runtime 1.6.0, Mail 1.3.0, Calendar 1.3.0, all on `main` (25d5597).
  - **Platform:** the model computer-use adapter and the publisher runner hook (issue #135); no resource registration (no files) or infrastructure release awaited.
  - Related proposals: §2; approval is non-exclusive.
- **Resources and total effort (required):** 23.5–28 person-days, the sum of the table's rows (11–13 construction and pages, 1.5 sources, 5–6 data, 2–2.5 integrations, 4–5 validation).
  - One-time LLM drafting of about 100,000 words, about USD 5–15, recorded; nothing else paid.
  - Node.js 18+ (22 for capture), Chromium via Playwright 1.56.1; no GPU.
  - **Footprint:** up to 6 MB source JSON, seed under 4 MB, no media.
- **Scope boundary and open questions (required):** one employee per instance; others act through events.
  - **Excluded:**
    - headcount catering (#290), delivery marketplaces (#111), recipes (#196)
    - home delivery, guest meals, breakfast and dinner
    - same-day orders (the 9 am window in [D])
    - payment rails and adding cards, photos
    - admin and restaurant interfaces
    - nutrition beyond calories
  - **Deferred:** a per-day subsidy type until the program offers more than one meal service a day.
  - **Invented rules** (confirm in design review):
    - office windows; Tuesday 12:00 publication; stored inclusive cutoffs
    - one order a day with up to two extras
    - autopilot eligibility, cap, score, ties, triggers and no re-run on changes; `strict` may-contain default
    - standing weekdays and tolerance; office moves
    - per meal covering the whole order; weekly allocation at cutoffs with home-office amounts; amount precedence
    - Monday versions and figures by delivery date
    - charging at the cutoff, `payment_required`, credit before card; replacement within the subsidy
    - the report window and decisions; the 14-day rating window and 1–2 exclusion
    - notice kinds; actors
  - **Open for design review:**
    - (1) Work & business as secondary domain
    - (2) the report window and remake cutoff
- **License and external dependencies (required):** Code MIT; synthetic data, including LLM-drafted text, CC0 1.0.
  - FDA, USDA FoodData Central and BLS facts are public domain or CC0 and cited in `contribution/dataset.json`.
  - No third-party text, assets, logos or trademarks in the package; the reference is named only in §1 and documentation.
  - Reference screenshots are PR attachments with URL and capture date, outside the MIT and CC0 grants; addresses use `.example`.
  - No external service at run time: clock and events are platform-driven.

Implementation and validation links will be added against these deliverables in the same PR after plan approval. Substantial scope changes will be returned for design review.
