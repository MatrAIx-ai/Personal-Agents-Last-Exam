# Creelpass evidence index

Scope: the approved proposal `proposals/environment/creelpass.md` (plan approved on PR #535 at commit
`f15aa70f`), updated for the implementation review of 2026-12-29 and the re-review of 2027-01-01 (sections
below). Runtime 1.6.0, Core API 1.2.0, Node.js 22.24 and 18.20 (unit tests 29/29, verifier 50/50, MCP acceptance
7/7 on both), Google Chrome via Playwright (Python) at 1280 x 900, 1024 x 900, 768 x 900 and 390 x 844. All runs use the synthetic household; no real account data is in any run.

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Data | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| W1 Waters, rules and reports | Required | `layout/` pairs rules_list, rule_detail, stocking, creel, waters | `gui/w1-rules/` (rule changes, one line per order, with the "Simulated rule change" label; order page; Marine Area 9 with rules in effect, photo and map), `gui/review/` | `tests/business.test.cjs` "W1 ..."; `tests/rules.test.cjs` (Register orders, marine and river seasons, unknown and varying answers); `tests/acceptance.mcp.cjs` W1 (published 15:00, readable 15:10 as upcoming, closed Friday 00:05, pamphlet rule Thursday 23:55, unpublished rule not listed) | Register rules, pamphlet rules, stocking, creel (`data/evaluation/`) | Passed |
| W2 Licenses and purchases (Example 1) | Required | `layout/` pairs landing, catalog, catalog_in, account, cart | `gui/w2-purchase/` (account, catalog, four items, quote $96.26 with the $10 fee line, quote_stale after the clock moved, retry, receipt, reload, licenses) | business: Example 1, controls (`not_eligible`, `duplicate_privilege`, `card_format_required`, `missing_prerequisite`), `quote_stale` at the July 2025 fee change; acceptance W2 (idempotent retry, `idempotency_conflict`, `stale_version`) | Products and fee versions (archived WDFW tables) | Passed |
| W2 Mailed paper card | Required | N/A (needs a real purchase) | covered by MCP | business and acceptance "W2 (mailed card)": `in_mail` -> `card.delivered` -> usable; `no_match`; `invalid_event` | — | Passed |
| W3 Catch record cards (Example 2) | Required | N/A in scoring (App-only screen; no signed-out WDFW page) | `gui/w3-catch/` (marked coho, unmarked coho with rule warning, crab tally 4, back/forward), `gui/w3-report/` (preview, submit, reported) | business: entries, correction, reports, `report_not_open`, `already_reported`, `preview_stale`, R6 halibut spaces; acceptance W3 | Household history replayed through the handlers | Passed |
| W4 Trips and alerts (Example 3) | Required | N/A (App-only) | `gui/w4-trip/` (trip form, planned, affected after a rule event, notification) | business: Example 3 (Geneva opens tomorrow, Meridian closed by a task rule, Morton stale; `license_missing`), `trip_in_past`, `unknown_person`; acceptance W4 | Real stocking dates and 2025-26 lake seasons | Passed |
| Agent / Infra separation, reset, events, history load | Required | — | — | `node runtime/cli.cjs verify --app apps/creelpass` (50 checks); acceptance "Agent connection ..." and "Reset ..." | — | Passed |
| Dataset coverage 2025-01-01..2026-12-31 | Required | — | — | `node dev/coverage.cjs --check` | `data/evaluation/coverage.json`: 23 of 24 months (January 2026 has no real release, survey or rule change in the scoped waters), 377 distinct dates, real share 0.94 | Passed, gap explained |
| Provenance and spot checks | Required | — | — | — | `data/evaluation/manifest.json`, `dataset.json`, `data/register-audit.md` (all 78 Register filings, 423 rules, each read against its text), `data/spot-check.md` (30/30 pamphlet rules; marine and river rows), `data/places.json`, `data/wsr-parse.json`, `data/pamphlet-parse.json` | Passed with listed limits |
| env-real-data evidence (record kinds, labels, report) | Planned in the proposal | — | — | `check_real_data.py` (skill `env-real-data`) | [`data/record-kinds.md`](data/record-kinds.md), [`data/real-data-report.html`](data/real-data-report.html) ([`.md`](data/real-data-report.md)), `data/real-data.json`, `data/labels.json` (3,165 labels: 3,074 real, 10 mixed, 81 synthetic), `data/examples/` (3 drawn records beside their saved source rows) | Passed: every public kind 100% real or mixed, leak scan clean; 3 advisory notes explained |
| Pictures | Planned | — | Photographs on 56 of the 106 water pages, the rules and places pages, the landing page and the account tiles; maps on every water page | — | `gui/public/photos/` (58 Wikimedia Commons photographs, credits, licences and SHA-256 in `credits.json`); search record for every water in `data/photo-search.md`; `gui/public/maps/` (107 USGS Topo images) | Passed |
| App integrations | None in v1 | — | — | — | — | N/A |

## Implementation review of 2026-12-29

All 22 items of the review on PR #535 (reviewed commit `9d67fba6`). Screens are in `gui/review/` unless named;
`gui/run.json` records each browser check.

| # | Item | Fix | Evidence |
| --- | --- | --- | --- |
| 1 | An opening loses its daily limit | Openings apply the limits they state; an unknown or varying answer states no limit | `tests/rules.test.cjs` "an opening keeps its daily limit"; `04-water-varies.png` |
| 2 | Register orders stored wrongly | Parser rewritten: area ranges, items numbered "1)", opening clauses, "except" lists, parts of areas, river reaches, one-day and listed dates, weekdays, odd days, weekly windows; every filing read against its text | `data/register-audit.md` (78 filings, 423 rules); `tests/rules.test.cjs` "Register orders ..."; `02-order-page.png`, `03-water-zones.png` |
| 3 | Marine seasons only for Area 9; rivers unknown; "closed" when unknown | Marine Areas 5-13 salmon for three editions by area, zone and division (`dev/marine-salmon.cjs`, pp. 116-131); the nine rivers by reach; statewide river rules (p. 23); crab and halibut read "unknown" between orders; parts that differ read "varies" | `tests/rules.test.cjs` "marine salmon seasons ..." and "what the App does not know ..."; `04-water-varies.png` |
| 4 | Rules list repeats orders | One line per order on the rules list and water pages; an order page lists its changes; one notification per order | `01-rules-one-line-per-order.png` (`run.json`: lines = orders); `tests/rules.test.cjs` "one notice for an order" |
| 5 | A future rule shows too early | Trips are marked and notified from the rule's publication | `tests/rules.test.cjs` "a rule published later ..." |
| 6 | No photographs | Every water searched on Wikimedia Commons: 56 water photographs and 2 page photographs, each with author, licence and source; 50 waters have no licensed photograph that shows them | `gui/public/photos/credits.json`; `data/photo-search.md`; `11-phone-water.png`; `w2-purchase/01-account-home.png` |
| 7 | Pages wider than a phone | One-column layout below 760 px; tables scroll inside their box (cards on a phone since the re-review, item 2); cart panel below the products | `run.json` "page width at 390 px" (20 pages, all 390); `10-phone-catalog.png` |
| 8 | New page opens in the middle | A new page opens at its top with focus on its title; back and forward keep their place (in long lists since the re-review, item 3) | `05-new-page-at-top.png` (`run.json`: scrollY 0, focus H1) |
| 9 | Lists hide records | Stocking and creel lists in pages of 50 with "Showing 51-100 of N" | `06-stocking-page-2.png` |
| 10 | Cart item can't be added after a removal | New items get a free item ID | `tests/review.test.cjs` item 10; `07-cart-remove-then-add.png` |
| 11 | Buttons fail silently | Clear Cart, Remove, Cancel trip, Mark all read and Unsubscribe say why and offer Reload | `08-stale-action-message.png` |
| 12 | Technical messages | Messages in words; schema and network failures explained; times as "8:15 p.m. on August 13, 2026" | `w2-purchase/06-quote-stale.png` |
| 13 | Expired quote leads nowhere | "Review price again" replaces Pay Now | `w2-purchase/06-quote-stale.png`, `w2-purchase/07-receipt.png` |
| 14 | Editing a trip note changes other data | The form lists every species on the trip and sends only changes; rule changes stay on a trip while they still apply | `tests/business.test.cjs` Example 3 |
| 15 | Correction refused or "already voided" | A new area alone re-derives the water; corrections follow the chain | `tests/review.test.cjs` item 15; `09-values-kept-after-correction.png` |
| 16 | Catch dated before a paper card arrived | Refused (R8) | `tests/review.test.cjs` item 16 |
| 17 | Illegal-catch warning off screen | The result of a save shows next to the entry form and takes focus | `w3-catch/03-coho-unmarked-warning.png` |
| 18 | Unsaved values lost | Forms keep typed values when another control re-renders the page | `09-values-kept-after-correction.png` (`run.json`) |
| 19 | Same alert subscribed twice | Refused with `already_subscribed` | `tests/review.test.cjs` item 19 |
| 20 | Focus lost after a filter | Focus returns to the same control | `run.json` "focus after a filter" |
| 21 | Anders's cards stay overdue | `dev/household.cjs` runs both reports | seed: `crc-0003`, `crc-0007` reported |
| 22 | Text faults | "Order Order", cut titles, "1)" headings, raw IDs and expired licences under "Print Active Privileges" fixed | `02-order-page.png`, `w2-purchase/09-licenses.png` |

Also fixed while searching for photographs, outside the 22 items: Lake Sawyer had the point and map of a
mountain lake with the same name on the Scenic quadrangle. GNIS lists two Lake Sawyers in King County, and the
name rule prefers class Lake over Reservoir. WDFW stocks the Black Diamond reservoir (kokanee fry and catchable
trout), so `dev/build-seed.cjs` now names that GNIS point (1513479), and the map was exported again. The other
seven lakes chosen by the same rule were checked against their quadrangles and are right (`data/places.json`).

## Implementation re-review of 2027-01-01

The three items of the re-review on PR #535 (reviewed commit `b01b176d`). Screens are in `gui/rereview/`;
`gui/run.json` records each browser check.

| # | Item | Fix | Evidence |
| --- | --- | --- | --- |
| 1 | Pages wider than the window at 768 and 1024 px | Below 1200 px the water page puts its photograph and map under the rules and the account home puts the privileges over the tiles; below 960 px the side menus go under the page; every table sits in a box that scrolls sideways when the table is wider than its column (`gui/style.css`, `fitTables` in `gui/js/ui.js`) | `run.json` "page width at 768 px" and "page width at 1024 px" (20 pages each, none wider than the window); `02-tablet-water.png`, `03-laptop-account.png` |
| 2 | Tables on a phone break words | Below 640 px each table row is a card with the column names beside the values and the first cell as its heading; words break only when one word is wider than the line (the `overflow-wrap: anywhere` rules are gone); ARIA roles keep the cards readable as a table | `run.json` "cards at 390 px" (no word broken in the middle; the Report link inside the screen) and the same word check on `/account`, `/orders`, `/trips` and both reports; `01-phone-cards.png` |
| 3 | Back loses the place in long lists | The App keeps the scroll position and focus of each history entry and restores them after the page is drawn again (`gui/js/app.js`); the browser's own restoration, which ran before the list was drawn, is off | `run.json` "back returns to the place in a long list": `/waters` 5000 to 5000, `/reports/stocking` 2500 to 2500, `/rules` 2000 to 2000, focus on the link that was used; `04-back-keeps-place.png` |

## Commands

```sh
cd apps/creelpass && npm test && npm run example && cd ../..
node runtime/cli.cjs verify --app apps/creelpass --output .artifacts/creelpass.json
node --test apps/creelpass/tests/acceptance.mcp.cjs
python3 apps/creelpass/tests/gui_workflows.py          # writes gui/ screenshots and gui/run.json
node apps/creelpass/dev/coverage.cjs --check
node apps/creelpass/dev/register-audit.cjs        # rewrites data/register-audit.md from data/wsr-parse.json
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/creelpass --dataset data/evaluation/dataset.json \
  --html apps/creelpass/evidence/data/real-data-report.html > apps/creelpass/evidence/data/real-data-report.md
```

`gui/run.json` lists every step in order with its URL, expected and observed result, screenshot, the Infra actions
(clock, events) and the MCP state checks made after the browser writes; it also records browser console errors
(none in the last run).
