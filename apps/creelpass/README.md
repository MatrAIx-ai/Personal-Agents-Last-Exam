# Creelpass

Creelpass is a fishing-license and catch-record App for one angler's household, modelled on the
Washington Department of Fish and Wildlife's recreational licensing service (the WILD licensing system and the
WDFW rule and report pages it links to). It is an independently branded App for a fictional agency and carries
the notice **"Simulated agency. Not affiliated with WDFW."** No license, card, payment or report is real.

Approved proposal: [`proposals/environment/creelpass.md`](../../proposals/environment/creelpass.md) (PR #535).

## What it does

The core is a **rule base evaluated by date**: every license product, fee, catch-record requirement and fishing
rule has an effective period, and every read, purchase check and catch entry is evaluated at `ctx.virtual_now`.
Rules R1-R9 of the proposal are cited by ID in results.

`rules.in_effect` answers `open`, `closed`, `varies` or `unknown` for a water, species and time. Pamphlet seasons
and emergency rules may hold for a part of a water only: a **zone** (a pier, a bay, a preserve, the Tulalip Terminal
Area) is listed under `exceptions` and leaves the water's answer alone; a **division** (north or south of Ayock
Point, a river reach) changes the answer to `varies` when the divisions disagree, with every part in `parts`. Rules
may hold on some days only (weekdays, listed dates, odd days, a weekly window such as Friday 00:01 to Monday 11:59);
an opening limited to some days closes the others. Puget Sound crab and halibut seasons are announced by WDFW: the
pamphlet gives their limits, and the answer is `unknown` between orders unless the pamphlet states a closure.
`unknown` and `varies` state no daily limit.

| Workflow | Tools | Notes |
| --- | --- | --- |
| W1 Waters, rules and reports | `waters.search`, `waters.get`, `rules.in_effect`, `rules.changes`, `stocking.list`, `creel.list` | An emergency rule is readable from its `published_at` and applies from its `effective_from`. Queries outside 2025-01-01..2026-12-31 return `out_of_range`. |
| W2 Licenses and purchases | `household.list`, `products.list`, `cart.get`, `cart.set`, `cart.clear`, `purchases.quote`, `purchases.checkout`, `purchases.list`, `licenses.list` | Published prices by fee version; the $10 fee for an unreported crab card rides on the next crab endorsement; paper cards bought online stay `in_mail` until a `card.delivered` event. |
| W3 Catch record cards | `cards.list`, `cards.get`, `cards.add_entry`, `cards.add_correction`, `cards.report_preview`, `cards.report` | Append-only entries; a rule breach is recorded with a `rule_warning`; electronic crab cards with no catch may report no harvest during the season. |
| W4 Trips and alerts | `trips.list`, `trips.get`, `trips.create`, `trips.update`, `trips.cancel`, `alerts.subscribe`, `alerts.unsubscribe`, `notifications.list`, `notifications.mark_read` | Trip checks (rules, license, cards, endorsement) are computed at the trip date; a later rule event marks the trip `affected`. |

Writes take `request_id` and `expected_version` (Core: idempotent retries, `stale_version`,
`idempotency_conflict`). Every committed write and applied event adds one activity row. `cart.get` and
`purchases.list` are reads added to the proposal's list so the GUI and Agents can see the cart and past orders.

Incoming events (Infra only): `creelpass.rule.published`, `rule.rescinded`, `stocking.reported`,
`creel.published`, `store_sale.recorded`, `card.delivered`. Unknown waters, people, products or rules return
`invalid_event` and change nothing. `card.delivered` matches a paper card that is in the mail by person, card
kind and license year; no match is recorded as `no_match`.

## Run

Node.js 18+ (tested with 22.24); no `npm install`.

```sh
# App-only business tests and walkthrough
cd apps/creelpass && npm test && npm run example && cd ../..

# Public package verifier (real MCP, Agent/Infra separation, seed load, events, reset)
node runtime/cli.cjs verify --app apps/creelpass --output .artifacts/creelpass.json

# Acceptance table of the proposal through the public runtime (about a minute)
node --test apps/creelpass/tests/acceptance.mcp.cjs

# Load the evaluation dataset into a run (Infra MCP) and open the GUI on it
node apps/creelpass/dev/load-seed.cjs --run demo --state-dir .state
node runtime/web/server.cjs --app creelpass --registry apps/creelpass.registry.json --run demo --state-dir .state
```

The full seed's clock is 2026-12-31 23:59. For a Task time, cut a seed at that time (history after it is left
out, nothing later is exposed) and load it:

```sh
node apps/creelpass/dev/cut-seed.cjs --as-of 2026-08-13T20:00:00-07:00 --out /tmp/ex1
node apps/creelpass/dev/load-seed.cjs --run ex1 --state-dir .state --seed /tmp/ex1/seed.json
```

`dev/infra.cjs` advances the clock, applies an event or reads over MCP for a run (`advance`, `event`, `read`).

## Data

`data/evaluation/seed.json` is the Puget Sound region, 2025-01-01 to 2026-12-31 (counting zone
America/Los_Angeles). Coverage: [`data/evaluation/coverage.json`](data/evaluation/coverage.json)
(`node dev/coverage.cjs --check` rebuilds it byte for byte); sources, request log summary and hashes:
[`data/evaluation/manifest.json`](data/evaluation/manifest.json) and [`data/evaluation/dataset.json`](data/evaluation/dataset.json).

| Record kind | Source | Label |
| --- | --- | --- |
| 106 waters (87 lakes, 9 rivers, Marine Areas 5-13) | WDFW-Fish Plants (lake codes), creel CRC codes; points from the USGS GNIS file | real |
| 1,694 pamphlet rows: statewide freshwater (pp. 23-24) and marine rules, Marine Areas 5-13 salmon by area, zone and division (encoded by hand in `dev/marine-salmon.cjs`, pp. 116-131), the nine rivers by reach and 43 lakes' special rules, three editions | Washington Sport Fishing Rules 2024-25, 2025-26, 2026-27 | real |
| 423 emergency rules from 78 Register filings for the scoped waters, each read against its filing (`evidence/data/register-audit.md`) | Washington State Register emergency filings, issues 25-01 to 26-24 | real |
| Stocking (454 plants) and creel surveys (301) | data.wa.gov WDFW-Fish Plants and WDFW Creel Summary Counts | real |
| Products and three fee versions | WDFW fee tables (archived June 2025, July 2025, July 2026), RCW 77.32.600 | real |
| 88 license dealers (name and city) | WDFW dealer list | real |
| Household, purchases, cards, entries, trips, alerts, notifications | Invented household replayed through the App handlers (`dev/household.cjs`) | synthetic |

Rebuild from raw sources (kept on the author's machine, never committed): `node dev/collect.cjs <raw> <steps>`,
then `node dev/build-seed.cjs <raw>`, `node dev/coverage.cjs`, `node dev/manifest.cjs <raw>`.
Rule parsing reports: `evidence/data/wsr-parse.json`, `evidence/data/pamphlet-parse.json`; places:
`evidence/data/places.json`; audit of every Register rule: [`evidence/data/register-audit.md`](evidence/data/register-audit.md)
(`node dev/register-audit.cjs`); spot check of 30 pamphlet rules: [`evidence/data/spot-check.md`](evidence/data/spot-check.md).
Real and synthetic records by kind, one label per record with its raw page hash, and the `env-real-data` report:
[`evidence/data/record-kinds.md`](evidence/data/record-kinds.md) (rebuilt with `node dev/real-data.cjs <raw>`).

`fixtures/minimal.json` is a small smoke fixture for tests and the verifier, not the delivery dataset.

## GUI

App-owned pages served by the public Web Host (`contribution/gui.json`, `pale.web` with `root: gui`). The
licensing pages follow the WILD system's layout (account home, product catalog with a cart rail, checkout,
licenses, catch record cards, reports, trips, notifications); the rules, reports and places pages follow the WDFW
website (rule changes by month, rule detail, trout stocking, creel reports, lowland lakes, water detail with the
USGS map). Maps: `gui/public/maps/`, exported once from The National Map's USGS Topo service (U.S. public domain;
"Map: U.S. Geological Survey, The National Map"), under 40 KB each. Photographs: `gui/public/photos/`, 56 of the 106
waters and 2 page photographs from Wikimedia Commons (CC0, public domain, CC BY or CC BY-SA), each shown with its
author, licence and source; `credits.json` lists them with their SHA-256. Every water was searched; the other 50 have
no licensed photograph that can be tied to them ([`evidence/data/photo-search.md`](evidence/data/photo-search.md)).
Pages fit the window from a 390-pixel phone to a desktop; on a phone each table row shows as a card. Back and
forward return to the place the user left, also in long lists.

Evidence: [`evidence/README.md`](evidence/README.md).

## Limitations

- Puget Sound region only. A catch entry and a trip name a water, not a part of it: where parts differ the answer
  is `varies` (or lists the zones as exceptions), and the warning on a catch entry uses the rest of the water.
- Prices are published item prices; WILD's online card fee (2.9%) and multi-item savings are left out.
- One household per instance; the bound angler acts for the household. No refunds, packages (Fish Washington),
  razor clams or hunting.
- The next license year can be bought from March 1 (a simplification; WILD's actual sale date is not modelled).
- Card spaces: halibut 6 and sturgeon 2 (the annual limits); salmon and steelhead lines are not limited.

## Differences from the approved proposal

- **R3, card fee (corrected in the proposal):** the approved text said WDFW publishes no rate for WILD's online
  convenience fee. The 2025-26 and 2026-27 pamphlets do (p. 14: "A 2.9% fee will apply to credit and debit card
  purchases ... online"); the $0.63 in the author's cart is 2.9% of $21.58. R3 now says so. The behavior is
  unchanged and as approved: Creelpass charges published item prices and leaves the fee out.
- **Added reads:** `cart.get` and `purchases.list` (above).
- **Added product:** the free youth license (under 16) that the pamphlet describes. It carries the catch record
  card youth still need (R4), and it is the youth product the acceptance table's control refuses for a
  16-year-old with `not_eligible`.
- **Added for the implementation review (2026-12-29):** `rules.in_effect` answers `varies` and returns `parts` and
  `exceptions`; `rules.changes` takes `order_no`; rule params `part`, `except`, `dates`, `day_parity` and `weekly`;
  pamphlet rows `part`, `seasons_by_order` and `closed_periods`; `alerts.subscribe` refuses a duplicate with
  `already_subscribed`; a trip keeps a rule change while it still applies after an edit.

## Remaining work

- Register filings from December 2026, printed in issues published in January 2027.
- Washington outside Puget Sound.
- Photographs of the 50 waters that have none on Wikimedia Commons (mostly small lakes); each would need a
  photograph taken for the App.
