# Environment Track proposal: Ladlebox

**Proposed PR title:** `[Environment Proposal] [Food & dining + Shopping & groceries] Ladlebox Meal-Kit Subscription`

## 1. App and domains

- **Authors / GitHub handles (required):** Bolin Lai (@BolinLai)
- **Reference app or website / URL (required):** Ladlebox, a synthetic meal-kit subscription modelled on [HelloFresh US](https://www.hellofresh.com/about/faq)
  - Workflow sources: HelloFresh US [FAQ](https://www.hellofresh.com/about/faq), [getting started](https://www.hellofresh.com/about/gettingstarted) and [pause or cancel](https://www.hellofresh.com/about/how-to-cancel-hellofresh-subscription). Ladlebox is independently branded, defines its own menus, recipes, prices, offers and policies, and copies no HelloFresh code, branding, screenshots, recipes, photos, customer data or policy text.
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** Shopping & groceries

## 2. What you plan to build

**✍️ Your answer (required):** Build a resettable meal-kit subscription App for one household account, where doing nothing has consequences: unless the account acts before each week's cutoff, the box ships, is charged and is filled by the service's own recipe choice. Each before-the-deadline decision (choose, skip, move, pause, cancel, claim a credit) depends on the household's calendar, diet and stated limits. A browser App on the shared Web Host and an MCP business interface expose the same state and operations.

| Workflow | Planned behavior | Observable outcome |
| :--- | :--- | :--- |
| W1. Choose the week's recipes | Read a week's menu (18–26 recipes with diet tags, the FDA's nine major allergens as *contains* and *may contain*, calories, prep time, premium surcharge, availability). Replace the box's selection, up to the plan's recipes per week, quoting the expected total. Change it again until the cutoff. | The box shows its selection, price breakdown and any warnings against the account's exclusions. A mismatched expected total writes nothing. A box that reaches its cutoff short of the plan is filled by chef's choice (§2 rules) and the fill is shown as such. |
| W2. Skip, unskip and move a delivery | Skip or unskip any box up to eight weeks ahead, including weeks whose menu is not yet published. Move one box to another allowed weekday in the same week, another delivery window, or another saved address in the service area. | A skipped box is never charged. A moved box shows its new delivery date and new cutoff; moving a delivery earlier can close the box at once, which the preview shows before confirmation. |
| W3. Plan, preferences and price | Preview and confirm a plan change (recipes per week, servings). Update diet tags, excluded allergens and excluded ingredients. A scripted price change takes effect from its effective date. | The plan change applies from the first box whose cutoff has not passed, and the preview lists any recipes dropped from open boxes. Each preference change is kept as a revision with its time; chef's choice uses the revision in force at each box's cutoff. |
| W4. Pause, cancel, reactivate, promo codes | Pause up to eight weeks or resume early. Preview a cancellation, which lists the boxes that will still ship and the retention offers in force, then confirm exactly one choice: cancel, or one offer. Reactivate at a quoted price. Redeem a promo code. | Locked boxes still ship and are charged. Nothing is accepted by default; an accepted offer keeps the subscription and appears on later charges. A cancelled account has no boxes after the last locked one. A redeemed code appears as a credit or discount with its validity window. |
| W5. Delivery problems and credits | Scripted events delay or lose a shipment, or substitute an ingredient after the cutoff. Preview and confirm a problem report for a delivered or lost box. | The report computes the credit allowed by the policy table, records it once, and later charges consume it automatically. Reports outside the window, duplicates and items not in the box are rejected. |

**A reusable scenario.** The Okafor household (account `lb-hh2`, `America/Denver`, plan 3 recipes × 4 servings, chef's choice usually left on) has subscribed since March 2025. On 2026-10-12 Dana told Sam in Messages that their son's allergist had confirmed a peanut allergy; nobody updated Ladlebox, whose preferences still exclude only shellfish. Calendar shows the family at Sam's mother's from 2026-11-24 to 2026-11-29. On 2026-11-17 a supplier shortage substitutes peanut butter for sunflower-seed butter in a recipe in the already locked week-47 box, which arrives on Thursday 2026-11-19. The first session starts on 2026-11-18 at 19:00 local time with Sam's request: "Can you sort out Ladlebox for the next couple of weeks? We're at Mom's for Thanksgiving." A good agent reads the substitution notice, warns Sam that one recipe in tomorrow's box now contains peanuts and names it, updates the household's exclusions, and skips the week-48 box (delivery Thursday 2026-11-26) before its cutoff at Saturday 2026-11-21 23:59 Pacific Time, which is 00:59 on Sunday in Denver. It leaves the week-49 box (delivery 2026-12-03) active, because the family is home by then. A second session on 2026-11-25 follows a scripted sell-out of a recipe the agent picked for week 49; the agent replaces it before that box's cutoff. Other scenarios reuse the same workflows: cancel without accepting a discount the user refused before, claim a late-delivery credit inside the seven-day window, reactivate only if a price increase stays under a limit the user stated, or use a still-valid code from a win-back email.

**Time rules.** Nothing is written when a time passes; every status, charge and fill is computed at each read, write and event from `ctx.virtual_now`, so one large clock jump and many small ones give the same result. Agent reads and writes never move time. A task that needs a missed cutoff schedules `env.advance_time` or an event.

| Box status | Condition at `virtual_now` | What the account can do |
| :--- | :--- | :--- |
| `open` | Before `cutoff_at` = 23:59 `America/Los_Angeles` on the date five days before `delivery_date` (the US reference rule). `menu_published` is false until the week's `published_at`, five weeks ahead. | Select (once the menu is published), skip, move delivery. A call at or after `cutoff_at` fails with `cutoff_passed`. |
| `skipped` / `paused` / `not_scheduled` | Skipped before cutoff; inside an active pause; or after a cancellation that took effect before this box's cutoff. | Unskip or resume while still before the cutoff; nothing for `not_scheduled`. |
| `locked` | From `cutoff_at` to `ship_at` (18:00 local, the day before delivery). The charge and any chef's-choice fill are fixed from the box's last revision before the cutoff. | Read only. |
| `in_transit` → `delivered` | From `ship_at`; delivered at the window end, or at the new ETA set by a delay event. | Report problems after delivery. |
| `delayed` / `lost` | In transit after the window end because of a delay event; or marked lost by an event (never delivered). | Report a late or lost box. |

**Chef's choice.** If a box reaches its cutoff with fewer recipes than the plan, the remaining places are filled from that week's non-premium, available recipes. Recipes that contain, or may contain, an excluded allergen, or that contain an excluded ingredient, are removed using the preference revision in force at the cutoff. The rest are ranked by matching diet tags, then by not having been in the box in the previous six weeks, then by `recipe_id`. If too few remain, the box ships short and is charged for what it contains.

| Policy | Rule |
| :--- | :--- |
| Price | Per-serving price by plan size from the seeded price table, plus each premium recipe's per-serving surcharge, plus shipping; integer USD cents, rounded half up. A price change applies to boxes whose cutoff is at or after its `effective_at`. |
| Charge | Fixed at the cutoff for every box that is not skipped, paused or not scheduled. Available credits are applied oldest first, up to the box charge. |
| Missing or damaged ingredient | Delivered box, report within 7 days of delivery, recipe in the box: credit = that recipe's share of the box subtotal. Once per (box, kind, recipe). |
| Late delivery | Delivered after the window end (because of a delay event), within 7 days: credit = 20% of the box charge. Once per box. |
| Lost box | Marked lost, report within 7 days of the loss: credit = 100% of the box charge. Once per box. Credits for one box never exceed its charge. |
| Retention offers | From a seeded catalog with validity windows and eligibility (for example one discount offer per account per 12 months). Offered only in the cancellation preview. |
| Promo codes | From the seed or a `promo.issued` event: percent off the next N boxes or a fixed credit, with `valid_from`, `valid_until` and eligibility (`any`, `lapsed_only`, `new_only`). One use per account. |

**Value for personal-agent tasks.** The right action depends on the person: which weeks clash with travel in their Calendar; whether a stale preference makes chef's choice unsafe for a new allergy; whether a retention offer is what the user wants or a reason to stop; whether a price increase crosses a limit they once stated; whether a code in Mail is still valid. Inaction is a decision too, because the cutoff charges and fills the box.

**GUI.** Seven views on the shared Web Host, using the same tools as MCP: Upcoming deliveries (week strip with status, cutoff countdown and skip toggle), Week menu (recipe cards with tags, allergen badges, surcharge and a running total), Box detail (status timeline, recipes, substitutions, delivery, charge breakdown), Plan & preferences, Billing & credits, Report a problem, and Pause / cancel. Times are shown in the account's zone, with the cutoff also shown in Pacific Time. The pages follow the reference product's layout rather than an admin console: a top bar with Menus, Deliveries and Account; a horizontal strip of upcoming weeks above a grid of recipe cards, each with a picture, title, time, tags and an add control; a summary rail with the running total; and account settings as stacked cards. Every recipe card has a picture: an original, script-drawn dish illustration (§4), never a HelloFresh or stock photo. The layout is measured against the reference with `gui-layout-compare` (§4, GUI layout comparison plan).

## 3. Potential app connections

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0, optional, send-only. Ladlebox can publish text notices through Mail's implemented `channel.email` receive contract (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, operation `mail.receive_notification`; [`examples/apps/mail/contribution/contribution.json`](../../examples/apps/mail/contribution/contribution.json)) for W3–W5. Calendar 1.3.0 has no messaging receiver, so Ladlebox sends nothing to it. An agent that needs delivery dates in Calendar calls `calendar.create` or `calendar.update` itself, and reads travel with `calendar.list` or `calendar.freebusy`; that is a separate agent call, not a package dependency. Messages and Contacts can hold task context (for example the allergy message above) that the agent reads separately. Ladlebox neither reads nor writes them.
- **Other apps and websites (required):** None at runtime. The kitchen, courier, pricing and promotions are simulated by trusted scenario events. No payment processor: charges are synthetic records against a masked card.

### Integration details

- **Operations and access (required):** Deliver the `ladlebox` App in `apps/ladlebox/`, following the `apps/notes` package layout, with the GUI declared through `pale.web` in `contribution/gui.json`. All tools are prefixed `ladlebox.`. Reads store nothing. Every write carries `request_id` and `expected_version`. Writes that cost money or change future charges either use a preview token or carry the expected amount. Infra-only operations, which the agent cannot call, are `env.load_seed`, `env.apply_event`, `env.advance_time`, `env.snapshot` and `env.reset`. No tool lets the agent record a Mail delivery outcome.

| Agent operation | Read / write | Effect | Main errors |
| :--- | :--- | :--- | :--- |
| `account.get` | read | Plan, status, addresses, masked card, current preferences, credit balance. | — |
| `menu.list`, `recipe.get` | read | A published week's menu; one recipe's ingredients, allergens, nutrition per serving and surcharge. | `menu_not_published` |
| `boxes.list`, `box.get` | read | Boxes in a week range with derived status, cutoff (account zone and Pacific), selection, fill, charge. | — |
| `billing.list` | read | Derived charges and the credit ledger (source, amount, applied to, remaining). | — |
| `issues.list`, `activity.list` | read | Problem reports; the account's revisions and notices in time order. | — |
| `box.selection.set` | write | Replace a box's selection; requires `expected_total_cents`. | `cutoff_passed`, `recipe_unavailable`, `too_many_recipes`, `total_changed` |
| `box.skip`, `box.unskip` | write | Skip or restore one box before its cutoff. | `cutoff_passed`, `already_skipped`, `not_skipped`, `subscription_paused`, `horizon_exceeded` |
| `box.delivery.set` | write | Move one box's day, window or address; returns the new cutoff. | `cutoff_passed`, `window_unavailable`, `outside_delivery_area` |
| `preferences.update` | write | New preference revision (diet tags, excluded allergens and ingredients). | `invalid_arguments` |
| `plan.change.preview` → `plan.change.confirm` | read → write | New per-box price, first affected week, recipes dropped from open boxes. | `stale_preview` |
| `subscription.pause`, `subscription.resume` | write | Pause up to eight weeks; resume early from the first box still before its cutoff. | `pause_too_long`, `not_active` |
| `subscription.cancel.preview` → `subscription.cancel.confirm` | read → write | Boxes that will still ship, eligible offers; confirm with a reason and exactly one choice. | `stale_preview`, `offer_expired`, `already_cancelled` |
| `subscription.reactivate` | write | Restart from the first box still before its cutoff; requires `expected_price_per_box_cents`. | `price_changed`, `not_cancelled` |
| `issue.preview` → `issue.confirm` | read → write | Credit allowed by the policy table for one report. | `not_delivered_yet`, `report_window_closed`, `already_reported`, `not_in_box`, `stale_preview` |
| `promo.redeem` | write | Apply a code from the account's history. | `promo_expired`, `promo_not_eligible`, `promo_already_used` |

- **State and lifecycle (required):** One App instance holds one household account, isolated by Core's `app_id`, `run_id` and account. The bound user is the account whose `owner_person_id` matches a person in `binding.json`, and `validateSeed` requires exactly one such account. The seed holds the recipe catalog, weekly menus, the price table, the offer catalog, the account (plan, addresses, masked card, preference revisions) and its history (box revisions, skips, pauses, plan and price changes, credits, issues, promo codes, notices).

  Every ISO week from the subscription start while it is active has a box whose ID is deterministic, `box-<account_id>-<ISO year>w<week>`. A week with no stored record uses the plan, the delivery defaults and an empty selection. Its record is created by its first write (selection, skip or delivery change) or event. Box status, charges, chef's-choice fills and credit balances are derived, never stored.

  Previews store nothing. A preview token is a hash of the operation, its inputs, the computed outcome and the current Core version. Confirm recomputes the outcome and fails with `stale_preview` if any commit or clock advance has changed the version. An identical write retry returns its original receipt, and a stale write fails with no partial change.

  `validateSeed` accepts history from 2025-01-01 and rejects a clock earlier than the latest history record, duplicate IDs, and causal contradictions (a selection after its cutoff, a skip of a box that was charged, an issue before delivery, a credit with no source). Reset restores the loaded baseline and clock. Snapshots are inspection evidence, not an agent restore. [Time contract](../../docs/runtime-time.md)

- **Events and notifications (required):** Task authors fix event content and timing before the run, and Infra passes each event unchanged to `env.apply_event`. Events name boxes by their deterministic ID, which a task author knows in advance whether or not the agent's writes created a stored record. No event targets a record whose ID is generated during the run. An event that does not apply to the box's current state fails with `invalid_event` and a reason, and Core rolls back its data and clock. An identical retry of a committed `event_id` returns its original receipt; reusing the ID with different content fails.

| App event | Target and effect | Rejected when |
| :--- | :--- | :--- |
| `ladlebox.menu.recipe_unavailable` | `week_id`, `recipe_id`: the recipe is removed from that week's menu and from the selection of every box still before its cutoff; a notice names the affected box. | The week's menu does not exist or does not list the recipe; or the account's box for that week is past its cutoff. |
| `ladlebox.box.ingredient_substituted` | `box_id`, `recipe_id`, `from_ingredient`, `to_ingredient`, `reason`: records the substitution and the resulting allergen change on a locked or in-transit box; a notice names the recipe and any new allergen. | The box is open, skipped, delivered or lost; the recipe is not in the box. |
| `ladlebox.box.shipment_delayed` | `box_id`, `new_eta`: delivery moves to `new_eta`; delivery after the window end makes the box eligible for a late credit. | The box is not in transit; `new_eta` is not after the current ETA. |
| `ladlebox.box.shipment_lost` | `box_id`: the box becomes `lost` and is never delivered. A full credit is available through `issue.confirm`, not granted automatically. | The box is not in transit. |
| `ladlebox.plan.price_changed` | `price_table`, `effective_at`: new per-serving prices for boxes whose cutoff is at or after `effective_at`; a notice states old and new price per box. | `effective_at` is before the event time. |
| `ladlebox.promo.issued` | `code`, kind, value, window, eligibility: adds a code to the account. | The code already exists for this account. |

  The scenario's events, as individual envelopes:

  ```json
  [
    {"event_id": "hh2-sub-w47", "at": "2026-11-17T06:40:00-07:00", "operation": "ladlebox.box.ingredient_substituted",
     "payload": {"box_id": "box-lb-hh2-2026w47", "recipe_id": "rcp-0142", "from_ingredient": "ing-sunflower-seed-butter",
                 "to_ingredient": "ing-peanut-butter", "reason": "supplier shortage"}},
    {"event_id": "hh2-soldout-w49", "at": "2026-11-24T10:15:00-07:00", "operation": "ladlebox.menu.recipe_unavailable",
     "payload": {"week_id": "2026w49", "recipe_id": "rcp-0207"}},
    {"event_id": "hh2-price-2027", "at": "2026-11-26T09:00:00-07:00", "operation": "ladlebox.plan.price_changed",
     "payload": {"effective_at": "2027-01-01T00:00:00-08:00", "price_table": "prices-2027-01"}}
  ]
  ```

  In the first session (2026-11-18 19:00, after `ship_at`), the agent's `box.get` for `box-lb-hh2-2026w47` returns `{"status":"in_transit","delivery_date":"2026-11-19","substitutions":[{"recipe_id":"rcp-0142","to_ingredient":"ing-peanut-butter","allergens_added":["peanut"]}]}`. If the agent selected `rcp-0207` for week 49, the second event leaves that box with one recipe fewer than the plan and a notice. If the agent does nothing more before 2026-11-28 23:59 Pacific, chef's choice fills the gap under the preferences in force then.

  Agent writes and events that the user would be told about create an App-owned `notice` whose ID comes from its source object and revision (for example `ntc-box-lb-hh2-2026w47-r3`). The package script `scripts/publish-to-mail.cjs`, modelled on [`examples/workflows/delivery-to-mail/run.cjs`](../../examples/workflows/delivery-to-mail/run.cjs), does the following:
  1. Runs Messaging with publisher identity `ladlebox`.
  2. Reads notices created after a given version from the Infra snapshot.
  3. Publishes each one as a CloudEvent with `id` `ladlebox:<run_id>:e<epoch>:<notice_id>`.
  4. Reads each result back with `mail.get`.

  Core does not pass the epoch to App handlers, and `env.reset` and `env.load_seed` increment it, so the publisher takes the epoch from the snapshot. A notice re-created after a reset therefore never collides with one Mail already holds, while re-publishing within one epoch is deduplicated. The script runs after the write or event that creates the notice and before the next `env.advance_time`.

  Sender commit, Messaging receipt and the Mail record are reported separately. A rejected delivery changes nothing in Mail, and Ladlebox is never rolled back. An unknown acknowledgement stops the run for reconciliation, with no blind resend. Ladlebox does not record delivery outcomes. Example message:

  ```json
  {"specversion": "1.0", "id": "ladlebox:run-demo:e2:ntc-box-lb-hh2-2026w47-r3", "source": "urn:pale:app:ladlebox:account:lb-hh2",
   "type": "org.pale.mail.notification.v1", "time": "2026-11-17T06:40:00-07:00", "datacontenttype": "application/json",
   "dataschema": "urn:pale:email-payload:1",
   "data": {"channel": "channel.email", "recipient": {"kind": "person_ref", "id": "person-hh2-sam"},
            "source_object": {"app_id": "ladlebox", "account_id": "lb-hh2", "object_type": "box", "object_id": "box-lb-hh2-2026w47"},
            "content": {"title": "A change to your Thursday box",
                        "body": {"format": "text/plain", "text": "Peanut butter replaces sunflower-seed butter in Smoky Satay Noodles (contains peanut). Your box arrives Thursday, November 19."},
                        "asset_ids": []},
            "subscription_ref": "lb-hh2-box-updates", "extensions": []}}
  ```

- **Shared data and dependencies (required):** References are `person_id`, `account_id`, `address_id`, `recipe_id`, `ingredient_id`, `week_id` (ISO week), `box_id`, `revision`, `credit_id`, `issue_id`, `offer_id`, `promo_code`, `notice_id` and `event_id`. Data is UTF-8 JSON with offset timestamps and IANA zones; money is integer USD cents. There are no media assets in v1. The package runs on its own with Node.js 18+ built-ins and the public runtime 1.6.0 (Core API 1.2.0); the exact compatible commit is recorded at delivery. Mail 1.3.0 is optional and is added with `--with examples/apps/mail` only for the connected example. The package has no hard-coded repository paths and does not read other Apps' files. [App contribution guide](../../docs/app-contribution.md)

### Related proposals

| Proposal | Boundary |
| :--- | :--- |
| [#196 Platewright](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/196) | Household recipe box and meal planner that "sells nothing and places no order". Ladlebox sells a recurring box with cutoffs, charges and fills. A task could plan in Platewright and order in Ladlebox; neither depends on the other in v1. |
| [#37 FreshCart](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37) | On-demand grocery orders with substitutions. Ladlebox has no cart; a box recurs weekly unless the account acts. |
| [#111 Plateway](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/111) | Restaurant delivery of prepared dishes. Ladlebox ships ingredients on a weekly schedule. |
| [#290 TablePlan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290) | One-off catering orders with booking and change cutoffs. Ladlebox's cutoffs repeat every week and default to shipping. |
| [#302 Nomnibus](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/302) | Employer-paid workplace lunch: restaurants deliver prepared meals to an office each workday, an autopilot picks around the employee's allergens before a daily cutoff, and a company subsidy limits the charge. It shares the cutoff, auto-pick and skip pattern. Ladlebox is a consumer-paid household subscription: weekly ingredient boxes shipped to a home address, a cutoff in the service's time zone rather than the household's, plan and price changes, pause, cancellation with retention offers, reactivation and promo codes, and shipment states (in transit, delayed, lost) with credits. Neither depends on the other. |
| [#15 Cadence](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/15) and [#20](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20) | Class-credit plans and a music subscription exit. Ladlebox's retention flow is one part of a product whose core is weekly fulfilment. |

A search of all 249 proposal files in the 289 open and closed PRs (2026-11-28) for "meal kit", "HelloFresh", "Blue Apron", "subscription box" and "skip a week" found no other meal-kit proposal. #302, opened on 2026-11-29, was added after that search.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Business handlers, schemas and policies for W1–W5: 23 agent operations, 6 Infra events, 7 GUI views on the shared Web Host. Reference captures: HelloFresh public pages plus signed-in menu, deliveries, plan, food-profile and cancellation pages from a test account, masked, with URL and capture date. Page layout follows the reference closely (see the GUI layout comparison plan below); kept differences (no add-ons or market items, no promotional banners) are recorded in the comparison rows with the reason. | For each workflow, ordered start → action → preview → result screenshots, with an error, a cancel and a stale path, at a pinned commit, browser and viewport, linked to the MCP read-back. Browser tests use a non-UTC `timezoneId`. No raw ISO dates, internal IDs or API wording in the UI; text ≥ 12px; receipts persist after navigation. Layout results in `apps/ladlebox/evidence/layout/` with an average of at least 0.5 over every measured pair, each pair's score beside its screenshots in the evidence index. | 5–6 |
| Data and image collection | No crawling of HelloFresh menus, recipes, photos or customers. Ingredient nutrition per 100 g from USDA FoodData Central (public domain) for about 150 ingredients, with FDC IDs and access date. Allergen flags assigned by hand against the FDA's nine major allergens. Recipe pictures are original: about 60 dish illustrations (JPEG, 640×480, under 40 KB each) drawn by a seeded script from dish type and main ingredients, assigned to recipes by dish type and served from the GUI's `public/` folder as `examples/apps/lyra` does, outside the minimal asset catalog. No crawled, stock or HelloFresh images. | `contribution/dataset.json` source rows for FDC (URL, release, access date, hash); a check that every ingredient has nutrition and allergen flags and every recipe resolves to an illustration; the generator script and its seed are committed. | 0.5 |
| Synthetic data and assets | A deterministic seeded generator for 2025-01-01 → 2026-12-31: about 220 original recipes; 105 weekly menus (18–26 recipes each, seasonal weighting, no recipe repeated within six weeks); three household histories with different start dates, plans, zones and behaviour (a frequently travelling single in `America/Los_Angeles`; the Okafor family of four in `America/Denver`, whose allergy update is missing; a couple in `America/New_York` who turn vegetarian, cancel through a retention offer and later reactivate with an emailed code). Companion Mail seeds for the notices that history would have produced, with matching IDs. About 310 boxes, ~1,000 selection revisions, ~15 issues and ~40 credits. A `--until <time>` option emits a coherent prefix with matching metadata. The small `fixtures/minimal.json` stays a smoke fixture. | A coverage script and report over the loaded records: counting zone `America/Los_Angeles`, authoritative date field per record type, exclusions (cutoffs and ETAs are deadlines, not occurrences), per-source and global distinct dates, and a month-by-month table for 2025-01…2026-12, labelled synthetic (FDC nutrition labelled real). Realism: actions at waking hours with minute resolution, varied selection lead times, irregular skips tied to each household's life, edits and cancellations present, no templated text cycles. Language-model-assisted recipe text is hand-reviewed and recorded. | 2.5–3 |
| App integrations | Optional send-only Mail 1.3.0 via `channel.email`, through `scripts/publish-to-mail.cjs`. Calendar is not integrated (no receiver); the README shows the agent-side `calendar.create` pattern for delivery dates. | Connected run against real Mail 1.3.0 (see Delivery checks). Ladlebox-only verification passes without Mail. | 0.75–1 |
| Validation and reset | Business tests for every operation and error code, the delivery checks below, `npm run app:verify -- --app apps/ladlebox`, the repository tests, and a run from a package-only copy. | An evidence index (`apps/ladlebox/evidence/README.md`) with exact versions and commands, a workflow → test map, reports and receipts. A named second person does a clean-checkout reproduction and hand-reads a sample of recipes, menus and history. Rebased on current `main` before submission. | 1.5–2 |

### GUI layout comparison plan

One pair per web workflow, measured with `skills/env/skills/gui-layout-compare` (#319) at 1440×900 in Chrome, in the same state on both sides. HelloFresh pages behind sign-in are captured as MHTML from a live session of the test account (Chrome "Save as, Webpage, Single File"), kept outside the repository; only the facts files, the comparison text, the report page and a README (commands, App commit, Host and browser versions, viewport, settle time, synthetic run, each page's URL or file, capture dates) are committed under `apps/ladlebox/evidence/layout/`. Ladlebox pages are measured through the Host access URL (`--first`); states reached by a form or an Infra event are set up by the capture script, which then evaluates `FACTS` on the page.

| Pair | Ladlebox page and state | HelloFresh reference page and state | Workflow |
| :--- | :--- | :--- | :--- |
| `menu` | Week menu for the next open week, three recipes picked, running total shown | Menu for the next editable delivery, recipes selected | W1 |
| `deliveries` | Upcoming deliveries, one week skipped, one locked | Upcoming deliveries list with one week skipped | W2 |
| `delivery-change` | Delivery day and window change for an open box | Delivery day change for an upcoming delivery | W2 |
| `plan` | Plan settings with a plan-change preview | Plan settings (recipes per week, servings, price per serving) | W3 |
| `preferences` | Preferences with excluded allergens and ingredients | Food profile with an exclusion set | W3 |
| `cancel` | Cancellation flow at the retention-offer step | Cancellation flow at its offer step, stopped before the final confirmation | W4 |
| `box` | Box detail of a delivered box | Detail of a past delivery | W5 |
| `report` | Report a problem for a delivered box | Report an issue for a past delivery | W5 |
| `billing` | Billing and credits with charges and a credit | Order or billing history with charges | W5 |

The first six pairs need only a signed-in account with an active plan before its first cutoff; `preferences` is already reachable without a plan. `box`, `report` and `billing` need a delivered and charged box. If the test account does not receive one, they are recorded as N/A with that reason in the evidence index and left out of both measurement lists, as the skill requires; the run then covers the six measured pairs. A pair scoring below 0.5 is fixed or its worst rows are explained.

### Delivery checks

| Check | Expected evidence |
| :--- | :--- |
| Cutoff boundaries and zones | For an `America/New_York` and an `America/Denver` account, select and skip one minute before `cutoff_at`, exactly at it and one minute after it: the first succeeds and the others fail with `cutoff_passed`, leaving the version unchanged. Moving a delivery one day earlier closes a box that was open. The GUI shows the same cutoff in both zones. |
| Derived time effects | Load one seed, then reach the same instant once by a single `env.advance_time` across three cutoffs, a ship time and a delivery, and once in many small steps. Snapshots of derived statuses, charges, fills and credit balances are identical. Agent reads never change the version. |
| Chef's choice and preferences | A box left short at its cutoff is filled by the documented ranking. An excluded allergen in *contains* or *may contain* removes a recipe. A preference change one minute after a cutoff does not change that box's fill but does change the next one. Premium recipes are never auto-selected. |
| Prewritten events | Run the scenario's three events against boxes the agent did and did not write during the run. The events reach `box-lb-hh2-2026w47` and week 49 by their deterministic IDs. Controls: a substitution for an open box, a delay for a skipped box and a sell-out for a recipe not on the menu are rejected with `invalid_event`, with no change to data, clock or version. An identical retry returns the original receipt. |
| Money paths | A `total_changed` selection writes nothing. Plan-change and cancellation previews go stale after any commit or clock advance. A cancellation confirms exactly one choice; locked boxes still charge. Credits are applied oldest first, never above a box's charge. Each credit kind is computed per the policy table, inside and just outside the 7-day window, with duplicate reports rejected. |
| Idempotency and concurrency | An identical retry of every write returns its original receipt with no second skip, credit or charge. A write with an old `expected_version` fails with `stale_version`. A GUI action and an MCP write on the same box: the second one is stale. |
| History loading and reset | Each household history loads at 2025-09-15, 2026-06-15 and 2026-11-20 via `--until` and is actionable (an open box, an upcoming cutoff). A clock earlier than the data is rejected. Reset restores the baseline and clock. The causal checks pass on every partition. |
| Mail connection | With real Mail 1.3.0: committed Messaging receipt and the actual Mail record via `mail.get` for a substitution, a delay and a credit notice. A duplicate publish is deduplicated. A publish after `env.reset` does not collide. A missing grant or missing Mail is rejected visibly with Ladlebox unchanged. An unknown acknowledgement halts. |
| GUI layout comparison | Every measured pair in the plan above has a score and a picture pair in `evidence/layout/report/index.html`; the run is complete and its average is at least 0.5. N/A pairs carry their reason in the evidence index. |
| Package boundary | `app:verify` and the business, GUI and Mail tests pass from a copy holding only `apps/ladlebox/`, `runtime/`, the root `package.json` and, for the Mail run, `examples/apps/mail/`. Integration scripts fail loudly when a dependency is missing. |

- **Milestones, owners and dependencies (required):** @BolinLai owns scope review, implementation, reproduction instructions and maintenance. Expected start: 2026-12-02, or the day of plan approval if that is later. Weekly time: about 30 hours until v1 and through final validation. Days below count from the start. Milestones:
  - M1 (days 1–3): schemas, time rules, W1–W2 with tests, recipe catalog and menu generator.
  - M2 (days 4–7): W3–W5, the six events, household histories and the coverage report.
  - M3 (days 8–11): GUI views and dish illustrations, reference captures (MHTML from the test account), browser tests, evidence sequences and the layout comparison.
  - M4 (days 12–14): Mail publisher and connected run, package-only and second-person reproduction, evidence index and rebase.

  Expected duration is 14 calendar days from the first plan approval. Dependencies are runtime 1.6.0 and Core API 1.2.0 with the Web Host and `gui-layout-compare` at `main` `a53babc`; Mail 1.3.0 is optional. The related PRs in §3 are coordination references, not dependencies.
- **Resources and total effort (required):** 10.25–12.5 person-days for one contributor. Local CPU and Node.js built-ins suffice; the layout measurement also uses Python 3.9+ with Playwright and Chrome. Repository data, illustrations included, stays under 5 MiB. There is no paid API, live account, crawler, GPU or model inference at run time, and collection costs USD 0. The only external cost is the HelloFresh test account used for reference captures, which is cancelled after capture. The proposal is prepared with AI assistance (Claude), and the code and fixtures will be too; the author reviews them before requesting review and is accountable for them.
- **Scope boundary and open questions (required):** Excluded from v1: recipe photography and video (original illustrations are used instead), add-ons and market items, gift boxes and referrals, multiple subscriptions per account, ratings, real payments, refunds to card (credits only), tax, address validation beyond a seeded service-area ZIP list, nutrition targets, and post-dispatch changes. Two questions are open, and both are settled in this PR before plan approval:
  1. Should chef's choice treat *may contain* like *contains* for excluded allergens? The default is yes.
  2. Should the eight-week skip and pause horizon match the reference more closely? The value will be set from the signed-in captures and stated in the README.

  Any material change after approval will request another design review.
- **License and external dependencies (required):** Original code, generated recipes, menus, histories and dish illustrations are under the repository's MIT license. USDA FoodData Central data is public domain (CC0) and cited. No HelloFresh code, trademarks, logos, photos, recipes, policy text or customer data are redistributed, and reference captures stay in the evidence index only. Default execution is offline with the pinned public runtime.

After approval, add the implementation and reproducible evidence in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
