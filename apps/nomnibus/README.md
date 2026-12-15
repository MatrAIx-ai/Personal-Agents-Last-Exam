# Nomnibus

Nomnibus is a self-contained PALE App package: version 1.0.0, runtime 1.6.0, Core API 1.2.0, built for environment proposal #302 (`proposals/environment/nomnibus-workplace-lunch.md`, the approved scope). It is a resettable workplace lunch program seen from one employee's account: her employer pays for a lunch that restaurants deliver to her office each workday.

- **Who:** Iris Kowalski (`person-iris`, account `acct-iris`), Data Platform team, Harbor office, at the fictional company Tallgrass Analytics (`tallgrass.example`). One employee per instance.
- **What she does:** reads the published schedules and menus; until each day's cutoff she picks, confirms, skips, moves or stops the autopilot's pick; she keeps her food profile, pays an amount due, reports a delivery problem and rates what she ate.
- **What the App does:** derives allergens from a shared ingredient table (never typed per dish), runs the autopilot under her declared allergens, orders at the cutoff, applies the subsidy and charges any overage to her card.
- **Who else acts:** the company, restaurants, couriers, the bank, support and the employee herself, through Infra events on the virtual clock. Every write and history entry records who acted.

All amounts are integer US cents and all times America/Chicago. All people, companies, restaurants and addresses are fictional and use `.example`.

## Status of the first version

The package holds the approved first-version scope and the two pages planned for M3:
- all 22 operations and 8 events;
- derivation, `validateSeed`, and the cutoff, autopilot and budget engines;
- the generator, the 2025-2026 dataset, the slicer and the coverage report;
- the notices, the host-run publisher and the connected example;
- business tests, reset and `app:verify` with Mail;
- all five pages: Week, Menu and dish, Orders and budget (first version), and Profile, Ratings and reports (planned for M3, delivered).

What remains is listed at the end. Results, from the committed evidence (`evidence/README.md` has the commands and versions):

| Check | Result | Evidence |
| --- | --- | --- |
| Business tests (`npm test`) | 53 of 53 on Node 18.20.8 and 22.23.5. In the verifier's copy of the package: 52 passed, 1 skipped (the W2 real-Core cutoff test loads Core from the repository's `runtime/`, which the copy lacks), 0 failed | `evidence/README.md` (`npm test` row); `evidence/app-verify.json` (business stage, Node 18.20.8) |
| Public verifier (`app:verify --with examples/apps/mail`) | passed: 56 of 56 checks and both stages (business, event-example) on Node 18.20.8 and 22.23.5 | `evidence/app-verify.json` (Node 18.20.8) |
| Connected example (real Nomnibus, Mail 1.3.0, Calendar 1.3.0, Messaging) | 27 of 27 checks, Node 22.23.5 | `evidence/connected-trace.json` |
| Permissions | 11 of 11 checks, Node 22.23.5 | `evidence/permissions-check.json` |
| Default seed and two slices through real Core | 11 of 11 checks; 26 of 26 staged events committed; reset round trip, Node 22.23.5 | `evidence/default-seed-run.json` |
| Dataset coverage, 2025-01-01 to 2026-12-31 | passed with 1 recorded deviation (notices); 543 distinct dates; 0 activity after any clock | `evidence/coverage.md`, `evidence/coverage.json` |
| Catalog checks (`check-catalog`) | 0 failures: allergens re-derived for 346 dishes, descriptions scanned, calories from FDC | `scripts/check-catalog.cjs` output |
| Generator byte identity (`generate-dataset.cjs --check`) | every file identical on Node 18.20.8 and 22.23.5 | command output |
| GUI sequences (headless Chromium) | 56 of 56 steps, 170 checks, all five pages, each with a reload and an independent event, plus the §2 error matrix (every §2 error a page can trigger, or N/A where the page offers no such control); 0 console errors, page errors or CSP violations; Node 22.23.5 | `evidence/gui-sequences.json`, `evidence/screenshots/` |
| Reference interaction (§4 Check) | the §2 sesame and off-site cases pass all 7 grader checks; a no-op leaves the seed byte-identical; the three wrong interactions fail by actor in state; 26 of 26 checks, Node 22.23.5 | `evidence/reference-interaction.json` |
| Real-data check (`env-real-data`) | PASS, no advisory notes: ingredients 100% mixed (FDC); every other kind private and synthetic, each with its reason | `evidence/data/real-data-report.md` |

## Setup and commands

Node.js 18 or newer; no npm dependencies, account or remote service. Commands marked "full work tree" need the repository's `runtime/` and the pinned Apps in `examples/apps/`. The capture needs Playwright 1.56.1 resolvable (the repository's `npm ci`) and Chromium (`npx playwright install chromium-headless-shell`).

From `apps/nomnibus`:

```sh
npm test                 # business tests: tests/business.test.cjs loads every tests/*.test.cjs
npm run check            # contracts drift check (scripts/build.cjs --check; also the first business test)
npm run build            # regenerate tools.json, schemas/, fixtures/policies.json and app.json event_types from scripts/contracts.cjs
npm run fixtures         # scripts/minimal-fixture.cjs: fixtures/minimal.json from scripts/decisive.cjs (--check for drift)
npm run example          # examples/run.cjs: applies examples/scenario.json (evt-7104) to the fixture
npm run connected        # examples/connected.cjs -> evidence/connected-trace.json (full work tree)
npm run permissions      # examples/permissions-check.cjs -> evidence/permissions-check.json (full work tree)
npm run dataset          # scripts/generate-dataset.cjs: data/default-seed.json, examples/schedule.json, data/slices/ (-- --check: byte identity)
npm run dataset:slice -- --clock <instant> [--out FILE]   # scripts/slice-seed.cjs: a seed valid at another clock
npm run coverage         # scripts/coverage-report.cjs -> evidence/coverage.json and .md (loads every seed through Core)
npm run default-seed     # examples/default-seed.cjs -> evidence/default-seed-run.json (full work tree)
npm run web              # examples/web-demo.cjs: the pages on the evaluation dataset (-- --seed minimal: the fixture)
npm run capture          # evidence/capture.cjs -> evidence/screenshots/ and evidence/gui-sequences.json (full work tree, Chromium)
npm run sources -- --raw <dir> [--offline]   # scripts/fetch-sources.cjs: re-download the public sources (network)
npm run check:catalog    # scripts/check-catalog.cjs: allergen re-derivation, tags, descriptions, calories, sizes
npm run reference-interaction   # examples/reference-interaction.cjs -> evidence/reference-interaction.json (full work tree)
npm run reproduce        # scripts/reproduce.cjs: the automated fresh-clone reproduction (writes outside the clone)
```

From the repository root:

```sh
npm run app:verify -- --app apps/nomnibus --with examples/apps/mail --output apps/nomnibus/evidence/app-verify.json
node runtime/web/server.cjs --app nomnibus --registry apps/nomnibus/registry.json --run web-demo --profile sandbox   # pages on the fixture
```

`service.cjs` uses the public runtime and embeds no server. `registry.json` lists only this App, at the fixture's clock. `npm run reproduce` (`scripts/reproduce.cjs`) is the automated fresh-clone reproduction: it clones one commit into a temporary directory, runs the reviewer's commands there in order and writes a report outside the clone; its committed result is `evidence/reproduction-automated.md`. It is not the human reproduction by a contributor who did not build the flows (What remains).

## Dependencies

`app.json` `dependencies` is empty and no external service runs. Two pinned Apps are optional run-time connections:
- **Mail 1.3.0:** receives the six notice kinds on `channel.email` through Messaging (`messaging.publishes`, wire `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`). `schemas/router-message.schema.json` is a byte-identical copy of Mail's, checked by a business test.
- **Calendar 1.3.0:** agent side only. The agent reads out-of-office, travel and off-site events with `calendar.list` and calls `nomnibus.days.skip` or `nomnibus.days.set_office`. Calendar receives nothing from Nomnibus.

`app:verify --with examples/apps/mail` does not exercise Mail while `dependencies` is empty; the connected example does.

## Operations and events

22 Agent operations `nomnibus.<area>.<verb>`, declared in `tools.json` with `read_only`, `scope` and `resource_target`. Targets are passed as `id`, so per-tool `ids` constraints apply. Writes take `request_id` and `expected_version`: a repeated `request_id` returns the stored receipt, a stale version is refused. Reads return `as_of` and change nothing. `fixtures/policies.json` has `scenario` and `sandbox`, both allowing all 22; tasks narrow them.

| Workflow | Tools | Business errors |
| --- | --- | --- |
| W1 Schedules, menus, allergens | reads `account.get`, `week.get`, `menu.get` (filters: tag, price, course, allergen-free, which also drops may-contain), `dishes.get` (flattened ingredients with their component, contains, may-contain, tags and calories for given options, her conflicts and ratings) | `not_found`, `not_published`, `company_closed`, `invalid_options` |
| W2 Picking and the cutoff | `days.pick`, `days.confirm`, `days.set_office` | `day_locked`, `company_closed`, `not_published`, `day_skipped`, `not_found`, `not_on_menu`, `dish_unavailable`, `invalid_lines`, `invalid_options`, `nothing_to_confirm`, `same_office`, `over_budget`, `payment_required` |
| W3 Autopilot and profile | `days.set_autopilot`; `profile.get` (with the ingredient list for dislikes), `profile.update` | `day_locked`, `company_closed`, `not_published`, `invalid_arguments` |
| W4 Skipping | `days.skip`, `days.unskip` | `day_locked`, `company_closed` (before `not_published`), `not_published`, `already_skipped`, `not_skipped` |
| W5 Budget and payment | `budget.get`, `payment.set_default`, `payment.pay_due` | `card_expired`, `nothing_due`, `not_found`, `invalid_arguments` |
| W6 Delivery and after | `orders.list`, `orders.get`, `orders.report`, `ratings.list`, `ratings.set`, `reports.list`, `notices.list` | `not_found`, `not_delivered`, `report_window_closed`, `remake_too_late`, `already_reported`, `invalid_lines`, `rating_window_closed`, `invalid_rating` |

Day writes check `day_locked` first, then `company_closed`, `not_published`, the tool's own codes, and the budget last. Picks that fail her profile are accepted and flagged (`profile_conflicts`), never refused.

Eight events, applied by Infra with `env.apply_event` (`schemas/events.schema.json`, `app.json` `event_types`). Each handler reads `at` as now and checks its rejections before changing anything, so a rejected event changes neither data nor clock.

| Event | Party | Effect | Rejected with |
| --- | --- | --- | --- |
| `nomnibus.schedule.published` | company | an office's week; for her office the days with `cutoff_at`, standing weekdays, the autopilot in date order, a `week_published` notice | `duplicate_schedule`, `unknown_restaurant`, `company_closed`, `restaurant_count`, `week_started` |
| `nomnibus.restaurant.cancelled` | restaurant | before the cutoff the autopilot re-selects (her own pick is dropped); after it the order is replaced within its subsidy or cancelled with refunds; one `meal_changed` per day | `not_scheduled`, `already_cancelled`, `already_delivered` |
| `nomnibus.menu.changed` | restaurant | revise, add or remove dishes from `effective_date`; a removal, or a revision that leaves her chosen configuration unservable (an option gone, no single main), acts as a cancellation; other changes only flag; locked orders keep their revision | `not_found`, `not_future`, `unknown_ingredient`, `allergen_mismatch`, `tag_mismatch` |
| `nomnibus.order.status` | courier | `out_for_delivery`, `delayed` (`order_delayed` notice), `delivered` (late after the window) | `not_ordered`, `order_cancelled`, `invalid_transition` |
| `nomnibus.company.policy_changed` | company | a policy version from a Monday; closures, office and team changes; `policy_changed` notice | `invalid_policy`, `effective_in_past`, `unknown_office` |
| `nomnibus.payment.declined` | bank | the charge `declined`, an amount due, `payment_declined` notice | `not_found`, `already_declined`, `refunded` |
| `nomnibus.report.decided` | support | `remade`, `refunded`, `credited` or `declined` within the W6 limits; `report_decided` notice | `not_pending`, `amount_too_high` |
| `nomnibus.employee.acted` | employee | one of her own 11 writes, under that tool's rules, actor `employee` | the write's codes |

`examples/schedule.json` holds the 26 events staged after the default seed's clock. `examples/scenario.json` is the verifier's event, evt-7104. The 8 proposal examples validate verbatim against the event schema (a build check).

## State, time and the grading read path

- **State.** App state is the catalog (231 ingredients, components, restaurants, dish revisions), offices with their windows, schedules, cancellations and policy versions. Account state is her profile with its history, cards, days with their selections or suggestions, orders, charges, payments, reports, ratings and notices. Run state (receipts, audit, event log) belongs to Core.
- **Seed.** `app.json` `fixtures.seed` is the smoke fixture `fixtures/minimal.json`: 57,825 bytes, 46 records, clock 2026-12-02T09:00:00-06:00 (Wednesday). The evaluation dataset is in `data/` (below).
- **No App clock.** Nothing fires on `env.advance_time`. Cutoffs (15:00 on the previous business day, inclusive, stored per day at publication), orders, charges, weekly allocation, projections, report and rating windows and late flags are pure functions of stored fields and the clock. Reads compute them; each write or event first stores the transitions due by its time, in date order (`src/settle.cjs`).
- **Grading read path (reviewer point 2).** Because `env.advance_time` runs no handler, a snapshot taken after a cutoff shows only stored records: the day still open, no order yet. Graders read the post-cutoff outcome in one of two ways:
  - a trusted business read (`nomnibus.orders.get`, `nomnibus.week.get`, `nomnibus.budget.get`), whose order views carry `stored:false` for an order that exists only in the computed state;
  - `require('apps/nomnibus/src/settle.cjs').effectiveState(snapshot.data, snapshot.virtual_now)`, the same function the reads use.
  A day's overage charge is `chg-YYYY-MM-DD`, so a scenario can name a charge before it exists.
- **Who acted.** `by = {actor, id, rule?}` on every write and history entry: `agent` with the `request_id` (MCP or a page), `employee` with the `employee.acted` event ID, `system` with `rule` (`autopilot`, `cutoff`, `replacement`, `closure`) and the triggering ID, or the event's party. Pages and views show only "you", "autopilot" or the party; graders read `by` from `env.snapshot`. Her own decisions (allergen and diet changes, picks that add a personal charge, the default card and paying, reports and ratings) are recorded, never blocked; a task wanting a hard barrier drops the tools from its policy.
- **Reset** (`reset_scope: app_instance`) restores this instance's seed, clock and baseline. Mail and Calendar records stay.
- **`validateSeed`** (rerun by Core on every state) rejects duplicate IDs, dangling references, allergen and tag mismatches, a selection off its day's menu, two orders on a day, totals unequal to their lines, subsidies above their policy or the week's allowance, refunds or credits above their limits, and activity after the clock.

## Notices, the publisher and the connected example

Each notice is an App record (`ntc-NNNN`, read by `nomnibus.notices.list`) whose title and text are rendered from stored facts (`src/notices.cjs`), with a deep link to a page. The six kinds: `week_published`, `meal_changed`, `order_delayed`, `payment_declined`, `report_decided`, `policy_changed`. Budget notices (`payment_declined`, `policy_changed`) link to their route only, because Mail's deep link allows no null `object_id`.

`src/publisher.cjs` is host-run. Right after a notice-producing event commits, the caller runs it with its own Agent connection (client `nomnibus-publisher`) and a trusted Messaging connection. It reads `nomnibus.notices.list` and `nomnibus.account.get`, picks the notices whose `event_id` is the event's, builds one CloudEvents 1.0 message per notice in the shape of proposal §3 and calls `router.publish` once each. A refused read (`source_read`) or a read at another version (`version_changed`) publishes nothing; a rejection is reported; an unknown acknowledgement halts; nothing retries. Nomnibus is never written to and stores no delivery status. Until the Task runner runs publishers (issue #135), scenario scripts call it, as the connected example does.

`npm run connected` writes `evidence/connected-trace.json` from real MCP processes: Nomnibus on the fixture, Mail 1.3.0 and Calendar 1.3.0 with one account each for Iris, and Messaging from `examples/router.json` (publisher `nomnibus`, one grant to `mail-iris` on `channel.email`).
1. **Notices.** evt-7102, the publisher (`meal_changed`); evt-7104 (no notice); the agent's 13:05 `wrong_item` report asking credit (`rpt-0013`); evt-7107, the publisher (`report_decided`). Both notices are committed in Mail with their Messaging receipts and Mail record IDs; publishing leaves Nomnibus byte-identical; the evt-7102 message equals the proposal's `ntc-0613` envelope byte for byte.
2. **Calendar.** The agent reads the seeded off-site (December 8 08:00 to December 9 17:00) with `calendar.list` and skips December 8 and 9 (actor `agent`); a skip after the cutoff is `day_locked` and both Apps are unchanged.
3. **Refusals and duplicates.** Without the grant: `recipient_not_authorized`, both Apps unchanged. The same `request_id`: `duplicate: true`. A new `request_id` for the same message: deduplicated on `(source, id)`.

Local commit, delivery and business confirmation (none: notices are informational) are reported separately. `tests/publisher.test.cjs` checks every notice kind against Mail's wire and payload schemas.

`npm run permissions` writes `evidence/permissions-check.json`: the Agent lists no `env.*` tool and each is refused; a policy without `nomnibus.payment.pay_due` hides and refuses it; `ids` constraints on `days.skip` and `orders.get`; a publisher whose policy lacks `nomnibus.notices.list` reports `source_read`.

## Web pages

The App's own pages (`gui/`, declared in `contribution/gui.json` through the optional `pale.web` extension, audience agent and user; the top-level audience stays `reviewer`) run on the public Web Host (`runtime/web/server.cjs`) over the Agent MCP connection under the same policy. Every control calls the same `nomnibus.*` tools an agent would, so every write is an Agent write with a `web-…` request ID. `gui/src/view.js` is a reviewer renderer, not the agent's interface.

| Page | Route | What it does |
| --- | --- | --- |
| Week | `#page=week` (default) | Five day cards (office, restaurants, cutoff, status, dish and price, subsidy and personal charge, flags) beside the week allowance; confirm, pick, skip with a note, unskip, move to the other office, autopilot on or off; refusals such as `day_locked` shown inline |
| Menu and dish | `#page=menu` | A day's menu with filters (tag, price, course, allergen-free); the dish panel with ingredients by component, contains, may-contain, tags, calories and options; a swap re-reads the allergens; pick with extras; `invalid_lines`; a stale form shows the conflict |
| Orders and budget | `#page=orders` (`#page=budget`: its budget section) | Order history with subsidy, credit and personal charge; order detail with window, ETA, late and history; week allowance; default card; pay an amount due; `card_expired` |
| Profile | `#page=profile` | Allergens (strict or contains only), diets, likes, dislikes (an ingredient picker from `profile.get`), autopilot weekdays, tolerance, one Save; the change history |
| Ratings and reports | `#page=ratings` | Delivered lines by order with stars and the 14-day window (`closes_at`), a report dialog, her reports and their decisions; `remake_too_late` |

Pages re-read on focus unless a form or dialog is open; a write from a stale page or form shows a conflict and overwrites nothing. Every route survives a reload. Text from records is rendered as text.

## Evaluation dataset

`npm run dataset` (`scripts/generate-dataset.cjs`, fixed seed `nomnibus-dataset-v1`) simulates every business day of 2025-01-01 to 2026-12-31 as a timeline of events applied through the App's own handlers (publications, her own actions as `employee.acted`, deliveries, menu changes, cancellations, policy versions, declines, report decisions), so the engines produce every record. The decisive weeks of `scripts/decisive.cjs` (November 9 to December 2, 2026) are inserted verbatim. `--check` rebuilds every file in memory and compares bytes.

| Seed | Clock | Bytes | Records | `loaded` | Schedule |
| --- | --- | ---: | ---: | ---: | --- |
| `fixtures/minimal.json` (smoke fixture) | 2026-12-02T09:00:00-06:00 | 57,825 | 46 | 66 | none |
| `data/default-seed.json` | 2026-12-02T09:00:00-06:00 | 1,397,728 | 1,184 | 1,560 | `examples/schedule.json`, 26 events to 2026-12-30 |
| `data/slices/2025-03-10.json` | 2025-03-10T09:00:00-05:00 | 353,557 | 118 | 151 | 996 events |
| `data/slices/2025-11-03.json` | 2025-11-03T09:00:00-06:00 | 747,715 | 521 | 680 | 593 events |
| `data/slices/2026-03-09.json` | 2026-03-09T09:00:00-05:00 | 907,667 | 739 | 970 | 389 events |
| `data/slices/2026-09-14.json` | 2026-09-14T09:00:00-05:00 | 1,232,759 | 1,057 | 1,384 | 82 events |

`loaded` is the count `env.load_seed` returned through real Core. Every seed loads in one `env.load_seed` request under the 2 MiB line (the default seed's request is about 1.44 MB) in under 200 ms, inside the reference client's 6 s; `evidence/coverage.md` has the exact request lines and times of the committed run.

- **Which seed carries the history.** `data/default-seed.json` carries Iris's whole 2025-2026 history: activity from 2025-01-02 to 2026-12-01 and her days through 2026-12-11 (the published week of December 7-11). Later publications, a menu change, deliveries, a cancellation, a decline and the fourth policy are staged in `examples/schedule.json`.
- **How a task loads it.** One `env.load_seed` request: the seed as `data`, the binding (`person-iris`, `acct-iris` and the account object IDs), `virtual_now` at the seed's clock, and a bundle of `contribution/dataset.json` with `expected_counts.records` set to `records(data).length` from `src/model.cjs`. Then apply the schedule's events with `env.apply_event` in order. `scripts/slice-seed.cjs` (`loadArguments`) builds that request; `examples/default-seed.cjs` runs it through real Core, applies the 26 events, resets, and loads two slices with 25 events each.
- **Volumes** (default seed with its schedule, `evidence/coverage.md`): 503 business days in the window (19 closures), 485 to the clock; 210 publications; 28 restaurants, 346 dishes, 74 components, 231 ingredients; 52 menu changes making 462 dish revisions (4 changes add sesame or tree nuts); 12 cancellations (5 after the cutoff); 4 policy versions; 330 orders (autopilot 61%, her picks 30%, confirmed suggestions 10%); 124 skips; 28 unconfirmed suggestions; 11 Millworks days; 187 ratings; 12 reports with every decision kind; 28 delays; 2 declines settled before the clock; 2 cards (one expired 2026-09); 8 profile changes; 152 notices (a recorded deviation, below). The policies `pol-0002` and `pol-0003` arrive in the timeline as events (`evt-pol-*`), so their records carry those event IDs.
- **Coverage.** `npm run coverage` counts every dated field in America/Chicago per month and record type, with distinct dates, gaps (closures only) and activity after each clock (none). 543 distinct dates over the evaluation dataset (2025-01-02 to 2026-12-30); the smoke fixture's 30 are reported apart.
- **Prices.** A drafted dish's catalog price stands at the 2026-10 index level; its base revision is deflated to the 2025-01 index and two menu changes per drafted restaurant bring it back to the anchor. The four proposal restaurants keep flat prices.
- **Size.** The source JSON (`data/`, `fixtures/`, `examples/schedule.json`) is 5.73 MB (5,730,065 bytes) against the proposal's 6 MB. Separately, the whole package is about 18.9 MB: 6.8 MB of JSON (with the generated contracts and the evidence) and 59 evidence pictures.

## Data and provenance

`contribution/dataset.json` lists seven sources, each with its terms, retrieval time and SHA-256 at download (collected ones) or its generation method (synthetic ones), and the records it informs.

- **Real:**
  - USDA FoodData Central (CC0 1.0): the FDC ID and kcal per 100 g of all 231 ingredients (229 SR Legacy, 2 FNDDS 2021-2023), as facts in `data/sources/fdc-foods.json`. 10 of them are labelled FDC nearest matches (for example garam masala to curry powder, harissa to sriracha). The 55 FNDDS lunch-food templates in `data/sources/fndds-templates.json` were given to the drafting prompts.
  - BLS CPI food away from home (CUSR0000SEFV, via FRED; public domain, citation requested): monthly values in `data/sources/bls-cusr0000sefv.json`, 375.532 (2025-01) to 400.850 (2026-10, the real anchor). 2025-10 is missing in the source and filled by labelled interpolation.
  - FDA, Food Allergies (public domain): the nine allergen codes, which `data/allergen-rules.json` applies to set every ingredient's `contains` and `may_contain`.
  - `scripts/fetch-sources.cjs` downloads every source (FDC, FRED and the FDA page) and records its retrieval time and SHA-256 in `data/sources/provenance.json`; the raw files stay outside the repository.
- **Mixed:** ingredient records (FDC ID and kcal real; name, allergens and flags by rule).
- **Synthetic:** everything else. All of Iris's records are synthetic: no public source holds an employee's orders. The company, offices, policies, schedules, restaurants, components and dishes are invented; dish calories are computed from FDC kcal times grams.
- **Drafted text** (`data/drafting.json`). The catalog of the 24 restaurants besides the four proposal restaurants was drafted once by an LLM (`gemma-4-31B-it`, open weights) on 2026-12-14 in 78 requests: their names, and their dishes' and components' names, descriptions, ingredients with grams, tags, options and prices, plus 26 further dishes and 3 components beside the proposal restaurants. The three prompt templates' SHA-256 are in `contribution/dataset.json` and `data/drafting.json`.
  - A second round by hand followed on 2026-12-15, after a pre-review, with no model request: 6 restaurant names coined by hand (so 18 drafted names remain), 38 dishes replaced and 64 dishes and 1 component edited, checked with the same rules.
  - Hand-written throughout: the four proposal restaurants with their 20 dishes and 8 components (`scripts/decisive.cjs`), 3 further components of theirs, and every cuisine, kitchen list and office list. IDs, calories and allergen sets are assigned by rule, never drafted.
  - The drafted fields come to 5,328 words: the names, descriptions and option labels of the 24 restaurants, 326 dishes and 66 components outside `scripts/decisive.cjs`, the hand edits included. Cost: no paid service; USD 0.
  - All 24 names (18 drafted, 6 coined by hand) were checked on the web as exact terms and match no existing business.
- **Real-data check.** `evidence/data/` holds the `env-real-data` manifest, one label per seed record (231 mixed ingredients, every other record synthetic), the record-kinds table, three drawn ingredient records beside their saved FDC rows, and the report. The check passes with no advisory notes. Ingredients are the one public kind: 100% mixed, a local collection of 13,225 FDC foods, the three drawn examples. Restaurants, components and dishes are private kinds: in the modelled program the restaurant roster, the program menus and the prices are the employer's program data, visible only inside an employee account, and the approved scope invents them (coined names, no third-party menus or text); dish compositions are grounded in the FNDDS templates and the real ingredient table, and allergens are derived from it. 

Licences: code MIT (`LICENSE`); synthetic data, including the drafted text, CC0 1.0; public facts keep their source terms. No third-party text, assets, logos or trademarks are in the package.

## Deviations from the proposal

1. **Charge IDs are date-derived.** A day's overage charge is `chg-YYYY-MM-DD` (reviewer point 2), not sequential. The proposal's evt-7106 names `chg-0057`; the package uses `chg-2026-11-13` for the same $2.40 charge. The verbatim example still validates against the event schema; applied to the fixture it answers `not_found`.
2. **Notices: 152, not 450-650.** The six notice kinds give one notice per Harbor publication, delay, cancellation-affected day, decline, report decision and policy version. At the volumes the other ranges set, that is about 150-180; more would need notices no event produces. The coverage report records it as a deviation, not a pass.
3. **The notice ID jump.** The generated history uses `ntc-0001` to `ntc-0149`; the hand-written decisive block continues at `ntc-0610` to `ntc-0612`, so the proposal's `ntc-0613` is the next notice (evt-7102). Reports end at `rpt-0012` the same way, so the agent's report is `rpt-0013`.
4. **Autopilot on keeps her pick.** Switching the autopilot on for a day where she picked or confirmed a dish keeps her selection and only flips the switch. It turns a still-eligible suggestion into the pick, and picks only when there is neither.
5. **The default card in profile history.** The default card has no record of its own, so `payment.set_default` records the change in `profile.history` (`default_card_id` from, to, with its actor).
6. **Budget notices link to their route only.** Mail's deep link has no null `object_id`, so `payment_declined` and `policy_changed` link to `budget` without an object.
7. **`meal_changed` facts.** They gained the optional `dish_ids` (a dish-level cancellation), `removed` (a `menu.changed` removal) and `changed` (a `menu.changed` revision that left her chosen configuration unservable, such as a dropped option).
8. **A policy closure cannot hit an ordered day.** The proposal says closures cancel those days with refunds. A closure on an ordered day needs that day locked, and `effective_in_past` rejects the event first. Closures therefore drop open days' selections (`company_closed`); the refund path is not reachable.
9. **A home-office change** moves her open days to the new office and re-runs the autopilot where her choice is not served there.
10. **A malformed day ID.** Reads (`menu.get`) answer `not_found`; the six day writes answer `not_published`, because `not_found` is not among every day write's codes.
11. **Design choices a reviewer may question.** The cutoff's history entries carry the day ID as their trigger, so a stored and a computed outcome are byte-identical. Autopilot-off days count in the weekly cap's divisor. `payment_required` compares the week's projected personal total before and after the change. `validateSeed` checks subsidies as upper bounds, so partial-history slices load. `declared_allergens` is an optional seed field, there only for the `allergen_mismatch` control.
12. **A second menu change for the same date.** Revisions are keyed by `effective_date`, so a `menu.changed` from a date that already has a revision replaces it. When a stored order already keeps that revision, the event is refused with `not_future` (choose a later date), so locked orders keep their revision.
13. **A revision that breaks her chosen configuration.** The proposal says menu changes other than a removal only flag selections. A revision that drops an option her open choice uses, or leaves it without exactly one main, makes that choice impossible to order as configured, so it acts as a removal: the autopilot rule applies (her own pick is dropped) and one `meal_changed` notice (`changed`) is added per affected day. Price, ingredient and tag changes still only flag.
14. **Option calories.** `dishes.get` gives the stored calories changed by FDC kcal × grams of what a swap or add puts in or takes out (a swap's added ingredient takes the removed one's grams; an added component its own; an added ingredient its option `grams`: the median of that ingredient's grams over the catalog's recipes, rounded to 5 g, 30 g if none). `sauce_on_side` and `extra_portion` change nothing: an extra portion names no ingredient or amount. Null when a changed ingredient has no kcal.
15. **The smoke fixture spans five weeks, not one.** `fixtures/minimal.json` holds the Harbor days of 2026-11-09 to 2026-12-11, because the decisive records need that history: the earlier weeks' orders, ratings and report feed the autopilot scores, the 10-day repeat penalty and the §4 examples. At 57,825 bytes it stays under the proposal's 100 KB.
16. **The reference captures were made with headless Chromium, not by hand.** The author captured the public pages [A]-[D] and [F] on 2026-12-15 with headless Chromium 141 at 1280×900 (pictures and MHTML), so each capture has a fixed viewport, browser and time. They go to the PR as attachments; they are not in the package.
17. **Drafting: a second, hand-written round, about 5,300 words, no cost.** The proposal plans one LLM drafting pass of about 100,000 words for about USD 5-15. The drafted catalog text is 5,328 words (short dish texts need far fewer words than estimated), its cost was USD 0 (no paid service), and a hand-written second round followed a pre-review (`data/drafting.json`: 6 names coined, 38 dishes replaced, 64 dishes and 1 component edited, no model request).

## Evidence

- `evidence/README.md`: the evidence index (commands, versions, results per workflow, the GUI sequence table).
- `evidence/app-verify.json`: the verifier report (Node 18.20.8).
- `evidence/connected-trace.json`, `evidence/permissions-check.json`, `evidence/default-seed-run.json`.
- `evidence/coverage.md`, `evidence/coverage.json`.
- `evidence/gui-sequences.json` and `evidence/screenshots/` (56), written by `evidence/capture.cjs`.
- `evidence/layout/README.md`: the GUI layout comparison, N/A for every pair, with the reasons; `evidence/layout/rule-comparison.md`: the rule-text comparison with [A]-[G], page by page and against [F]'s commands.
- `evidence/reference-interaction.json`: the proposal §4 reference interaction, the no-op and the three wrong interactions, graded by `examples/grader.cjs`.
- `evidence/reproduction-automated.md`: the automated fresh-clone reproduction (`npm run reproduce`), refreshed for each commit.
- `evidence/data/`: the `env-real-data` manifest, labels, record kinds, examples and report.

## Reference and provenance

Nomnibus is an independently branded synthetic program. Its workflow reference, public pages only, read 2026-11-29 (proposal §1):
- [A] https://forkable.com/office-lunch
- [B] https://forkable.com/help/customer
- [C] https://forkable.com/help/restaurant
- [D] https://forkable.com/forkable-vs-doordash/
- [E] https://forkable.com/terms (v2.1.1, 2024-05-23)
- [F] the unofficial open-source client https://github.com/benfwalla/forkable (README "Order vs. Don't order, and suggested meals"; `confirm`, `dont-order`, `skip`)
- [G] https://www.g2.com/products/forkable/ (a review citing a 2 pm cutoff, from a search excerpt)

No code, names, logos, menus, prices, screenshots or data of the reference are used. Everywhere else in this package it is called "the reference" or [A]-[G]. Rules not taken from [A]-[G] are invented and listed in proposal §4 ("Invented rules"). `evidence/layout/rule-comparison.md` compares each page's rules with what [A]-[G] state.

The captures of [A]-[D] and [F] were made by the author on 2026-12-15 with headless Chromium 141 at 1280×900, for attachment to the PR. They are third-party pages, attached to the PR for review only. They are not in the package and fall outside the MIT and CC0 grants.

## What remains

- **GUI layout comparison (M3):** N/A for every pair (`evidence/layout/README.md`). The reference's signed-in employee pages are unavailable (no account; the proposal excludes accounts and crawling), so no pair can be scored. Planned pairs, compared meanwhile by rule text in `evidence/layout/rule-comparison.md`: Week with [A], [D], [F]; Menu and dish with [A], [C]; Orders and budget with [B]; Profile with [A]; Ratings and reports with [B]. States without a public screenshot (the budget breakdown, the per-day autopilot switch, report decisions) are recorded gaps.
- **Reference captures:** the public pages [A]-[D] and [F] were captured by the author with headless Chromium on 2026-12-15, for attachment to the PR with URL and capture date. Attaching them is the owner's step.
- **Human read-through (M3, owner):** the storyline and a 10% dish sample; the reading pack is ready outside the repository, and the result is recorded in `contribution/dataset.json`.
- **Fresh reproduction (M3):** by a contributor who did not build the flows, named before M3. The automated fresh-clone run (`npm run reproduce`, `evidence/reproduction-automated.md`) does not replace it.
- **Publisher runner hook:** no platform hook runs the publisher yet (issue #135); scenario scripts and the connected example call it.
- **Design review:** confirmation of the invented rules (proposal §4) and of the deviations above.
