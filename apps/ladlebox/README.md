# Ladlebox

A resettable meal-kit subscription for one household account, modelled on the HelloFresh US workflow and independently branded. Unless the household acts before each week's cutoff, the box ships, is charged and is filled by chef's choice. The approved scope is [`proposals/environment/ladlebox.md`](../../proposals/environment/ladlebox.md) (approved on PR #306 at `585373ae`); changes agreed after approval are listed under [Revised scope](#revised-scope).

- **Agent interface:** 23 MCP business tools (`ladlebox.*`, [`tools.json`](tools.json)), 11 reads and 12 writes.
- **Infra interface:** the six-operation lifecycle baseline (`env.load_seed`, `env.apply_event`, `env.snapshot`, `env.reset`, `env.event_status`, `env.validate_bundle`); `env.advance_time` is provided by the host.
- **Web app:** a browser App on the shared Web Host that uses the same tools ([GUI](#web-app)).
- **Runs on its own** with Node.js 18+ built-ins and the public runtime 1.6.0 (Core API 1.2.0). No other App, no files outside this directory.

## Workflows

| Workflow | Tools | Pages |
| --- | --- | --- |
| W1. Choose the week's recipes | `menu.list`, `recipe.get`, `box.selection.set` | `/menu/<week>` |
| W2. Skip, unskip and move a delivery | `boxes.list`, `box.get`, `box.skip`, `box.unskip`, `box.delivery.set` | `/`, `/deliveries`, `/deliveries/<week>/change` |
| W3. Plan, preferences and price | `plan.change.preview` → `plan.change.confirm`, `preferences.update`, event `plan.price_changed` | `/account/plan`, `/account/preferences` |
| W4. Pause, cancel, reactivate, promo codes | `subscription.pause`, `subscription.resume`, `subscription.cancel.preview` → `.confirm`, `subscription.reactivate`, `promo.redeem` | `/account/subscription`, `/account/subscription/cancel`, `/account/billing` |
| W5. Delivery problems and credits | `issue.preview` → `issue.confirm`, `issues.list`, `billing.list`, events `shipment_delayed`, `shipment_lost`, `ingredient_substituted` | `/deliveries/<week>`, `/deliveries/<week>/report`, `/account/billing` |

`<week>` in a route is an ISO week such as `2026-W49`; records use `2026w49`. Every box has the deterministic ID `box-<account_id>-<ISO year>w<week>`, so a task author can name it in advance whether or not the agent's writes created a stored record.

## Time rules

Nothing is written when time passes. Box status, charges, chef's-choice fills and credit balances are computed at each read, write and event from `ctx.virtual_now`, so one large clock jump and many small ones give the same result (tested). Agent reads and writes never move time.

| Box status | When |
| --- | --- |
| `open` | Before `cutoff_at`: 23:59 Pacific Time on the date five days before delivery. |
| `skipped`, `paused`, `not_scheduled` | Skipped before the cutoff; inside a pause; after a cancellation that took effect before the cutoff. |
| `locked` | From the cutoff to `ship_at` (18:00 in the account's zone, the day before delivery). Charge and fill are fixed. |
| `in_transit` → `delivered` | From `ship_at`; delivered at the window end or at a delayed ETA. |
| `delayed`, `lost` | Still in transit after the window end because of a delay event; marked lost by an event. |

A delivery move whose new cutoff has already passed closes the box at once; `box.get` lists every day and window with the cutoff it would have and `closes_box_now`, which the delivery-change page shows before saving.

**Chef's choice.** At the cutoff, empty places are filled from the week's non-premium, available recipes, excluding any recipe that contains *or may contain* an excluded allergen, or uses an excluded ingredient, under the preference revision in force at the cutoff. Ranking: matching diet tags, then not in the previous six boxes, then recipe ID. If too few remain, the box ships short and is charged for what it contains.

**Money.** Integer USD cents, rounded half up. Per-serving price by plan size from the price table in force at the box's cutoff, plus premium surcharges per serving and shipping. A discount from an offer or code applies to the recipes, not shipping; credits are applied oldest first, never above a box's charge. Credits: a missing or damaged ingredient is that recipe's share of the subtotal; a late box 20% of its charge; a lost box 100%; each within 7 days and once.

**Policy values** live in the seed's `policy` object, so a task can vary them: `skip_horizon_weeks` (8, with `skip_horizon_captured_at`), `pause_max_weeks`, `cutoff_days_before_delivery`, `report_window_days`, `late_credit_percent`, delivery days and windows, and the service-area ZIP codes.

## Writes, previews and errors

Every write carries `request_id` and `expected_version`; Core returns the original receipt for an identical retry and `stale_version` for an old version. Writes that cost money either carry the expected amount (`box.selection.set` → `total_changed`, `subscription.reactivate` → `price_changed`) or use a preview: `plan.change`, `subscription.cancel` and `issue` previews store nothing and return a `preview_token` that binds the operation, its inputs, the computed outcome, the clock and a digest of the business data. Confirm recomputes it and fails with `stale_preview` after any commit or clock advance.

Error codes: `cutoff_passed`, `menu_not_published`, `recipe_unavailable`, `too_many_recipes`, `total_changed`, `already_skipped`, `not_skipped`, `subscription_paused`, `horizon_exceeded`, `window_unavailable`, `outside_delivery_area`, `box_not_active`, `plan_unavailable`, `pause_too_long`, `not_active`, `already_cancelled`, `offer_expired`, `not_cancelled`, `price_changed`, `not_delivered_yet`, `report_window_closed`, `already_reported`, `not_in_box`, `not_eligible`, `promo_expired`, `promo_not_eligible`, `promo_already_used`, `stale_preview`, `not_found`, `invalid_arguments`.

## Scenario events

Infra applies them unchanged with `env.apply_event`; each names boxes by their deterministic ID. An event that does not fit the target's current state fails with `invalid_event` and Core rolls back data and clock.

| Event | Effect | Rejected when |
| --- | --- | --- |
| `ladlebox.menu.recipe_unavailable` | Removes the recipe from the week's menu and from the account's open box, with a notice. | The menu does not list it; the box is past its cutoff. |
| `ladlebox.box.ingredient_substituted` | Records the substitution and any allergen it adds, with a notice. | The box is open, skipped, delivered or lost; the recipe is not in it. |
| `ladlebox.box.shipment_delayed` | Moves the ETA; arrival after the window makes a late credit available. | The box is not in transit; the ETA is not later. |
| `ladlebox.box.shipment_lost` | Marks the box lost; a full credit is available through `issue.confirm`. | The box is not in transit. |
| `ladlebox.plan.price_changed` | Schedules a price table (by draft ID or inline) for boxes whose cutoff is at or after `effective_at`. | `effective_at` is before the event. |
| `ladlebox.promo.issued` | Adds a code to the account. | The code already exists. |

[`examples/scenario.json`](examples/scenario.json) is the worked scenario's substitution; `npm run example` runs the first session.

## Notices and the epoch in the CloudEvent `id`

Writes and events the household would be told about create an App-owned notice whose ID comes from its source object and a per-object sequence (`ntc-box-lb-hh2-2026w47-r1`). The Mail publisher (`scripts/publish-to-mail.cjs`) publishes each notice as a CloudEvent with `id` `ladlebox:<run_id>:e<epoch>:<notice_id>`, taking the epoch from the Infra snapshot.

**Keep the epoch in that `id`.** The router's deduplication identity takes its epoch from the *receiver's* snapshot. If Ladlebox is reset and Mail is not, a notice re-created after the reset would otherwise repeat a message `id` Mail already holds and be dropped as a duplicate. Ladlebox's own epoch in the `id` is what keeps it distinct, while re-publishing within one epoch is still deduplicated.

## Calendar, from the agent's side

Ladlebox sends nothing to Calendar (Calendar 1.3.0 has no messaging receiver). An agent that wants delivery dates in Calendar calls Calendar itself:

1. `calendar.freebusy` or `calendar.list` over the delivery weeks to see who is away.
2. `ladlebox.boxes.list` for the delivery dates and windows, then `ladlebox.box.skip` for weeks nobody is home.
3. `calendar.create` with the box's date and window for each delivery kept, and `calendar.update` when `box.delivery.set` moves one.

## Run it

From the repository root:

```sh
cd apps/ladlebox && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/ladlebox --output .artifacts/ladlebox-verify.json
npm run contracts:check
node apps/ladlebox/scripts/serve-web.cjs          # prints the access link for the web app
node apps/ladlebox/tests/browser.cjs              # control pass; needs: npm ci && npx playwright install chromium
```

`scripts/build-tools.cjs` and `scripts/build-schemas.cjs` regenerate `tools.json` and the App-owned schemas; run `npm run contracts:build` afterwards so `contribution/contribution.json` matches.

## Web app

`contribution/gui.json` declares the `pale.web` extension: `gui/index.html` and `gui/app.js` (plain ES modules, no build step), `web.style` → `/style.css`, `web.icon` → `/favicon.svg`, `web.root` = `gui` with `web.spa: true` so a direct visit to any path route works, and `public/` for dish pictures. Times are shown in the account's zone, with cutoffs also in Pacific Time. Every action is a business tool call carrying the version the page was rendered from; a stale page shows the conflict instead of overwriting.

## Data

The default seed is `fixtures/lb-hh2.json`: the Okafor household from January 2025 to its clock, 2026-11-18T09:00:00-08:00. `fixtures/lb-hh1.json` and `fixtures/lb-hh3.json` hold two more households on the same catalog, each with its own `binding-*.json`. `fixtures/minimal.json` is a small smoke fixture for the business tests only.

| Part | Where it comes from |
| --- | --- |
| Nutrition per 100 g | Real: USDA FoodData Central, SR Legacy (public domain), joined by FDC ID in `data/ingredients.txt`. Where USDA has no exact entry the closest one is used and noted there. |
| Allergen flags | Set by hand against the FDA's nine major allergens. |
| 219 recipes | Synthetic: original text and step-by-step cooking directions in `data/recipes-*.txt`, drafted with a language model. The recipe window shows the directions. Calories, allergens and most diet tags are computed from the ingredients. Every recipe includes 1 g of salt per serving. |
| Dish photos | Real: 130 of 219 recipes have a CC0 or public-domain photo from Wikimedia Commons, credited in `data/photos.json`. Each shows the kind of dish, not the exact recipe, so sides and garnishes can differ; the ingredient list and allergen flags are what counts. The other 89 show a titled placeholder. |
| 105 weekly menus | Synthetic: `scripts/build-catalog.cjs`; 18–26 recipes a week, weighted by season, none repeated within six weeks. |
| Household histories | Synthetic: `scripts/generate.cjs` replays each household through the App's own operations and events. One box ships short on purpose (`lb-hh1`, 2026w12). |

```sh
node scripts/build-catalog.cjs                     # checks the catalog and prints its statistics
node scripts/generate.cjs --household hh2          # rewrites fixtures/lb-hh2.json, byte for byte
node tests/history.cjs                             # loads each history at three dates
node scripts/coverage.cjs --seed fixtures/lb-hh2.json
```

Each seed records the clock it is built for in `seed_info.virtual_now`; Infra passes it to `env.load_seed`, and `fixtures/clock.json` holds the same time for App-only launches.

## Revised scope

Raised by the reviewer at approval (PR #306, 2026-12-13) and carried into the App rather than the frozen proposal:

1. *Open:* the reviewer asked for real menus, recipes, plans and prices from HelloFresh's public pages. HelloFresh's Terms of Use forbid copying site material without written consent, so nothing has been collected; the author proposed openly licensed sources instead (PR #306, 2026-12-23) and is waiting for the reviewer's choice. Until then the catalog is synthetic apart from USDA nutrition.
2. The seed records the `virtual_now` it is built for (`seed_info.virtual_now`), with `fixtures/clock.json` for App-only launches.
3. `web.icon` is an SVG (`public/favicon.svg`); path routes use `web.root` with `web.spa: true`.
4. The `box`, `report` and `billing` layout pairs are N/A regardless of the test account.
5. Pages pass by eye beside HelloFresh's; the comparison rows record what still differs, with its reason.

## License

Code: MIT ([LICENSE](LICENSE)). Data provenance and reuse conditions: [`contribution/dataset.json`](contribution/dataset.json).
