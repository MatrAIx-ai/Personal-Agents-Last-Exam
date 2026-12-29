# Creelpass evidence index

Scope: the approved proposal `proposals/environment/creelpass.md` (plan approved on PR #535 at commit
`f15aa70f`). Runtime 1.6.0, Core API 1.2.0, Node.js 22.24 (also passed on Node.js 18.20: unit tests, verifier, MCP acceptance), Google Chrome via Playwright
(Python) at 1280 x 900. All runs use the synthetic household; no real account data is in any run.

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Data | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| W1 Waters, rules and reports | Required | `layout/` pairs rules_list, rule_detail, stocking, creel, waters | `gui/w1-rules/` (rule changes with the "Simulated rule change" label, rule detail, Marine Area 9 with rules in effect and map) | `tests/business.test.cjs` "W1 ..."; `tests/acceptance.mcp.cjs` W1 (published 15:00, readable 15:10 as upcoming, closed Friday 00:05, pamphlet rule Thursday 23:55, unpublished rule not listed) | Register rules, pamphlet rules, stocking, creel (`data/evaluation/`) | Passed |
| W2 Licenses and purchases (Example 1) | Required | `layout/` pairs landing, catalog, catalog_in, account, cart | `gui/w2-purchase/` (account, catalog, four items, quote $96.26 with the $10 fee line, quote_stale after the clock moved, retry, receipt, reload, licenses) | business: Example 1, controls (`not_eligible`, `duplicate_privilege`, `card_format_required`, `missing_prerequisite`), `quote_stale` at the July 2025 fee change; acceptance W2 (idempotent retry, `idempotency_conflict`, `stale_version`) | Products and fee versions (archived WDFW tables) | Passed |
| W2 Mailed paper card | Required | N/A (needs a real purchase) | covered by MCP | business and acceptance "W2 (mailed card)": `in_mail` -> `card.delivered` -> usable; `no_match`; `invalid_event` | — | Passed |
| W3 Catch record cards (Example 2) | Required | N/A in scoring (App-only screen; no signed-out WDFW page) | `gui/w3-catch/` (marked coho, unmarked coho with rule warning, crab tally 4, back/forward), `gui/w3-report/` (preview, submit, reported) | business: entries, correction, reports, `report_not_open`, `already_reported`, `preview_stale`, R6 halibut spaces; acceptance W3 | Household history replayed through the handlers | Passed |
| W4 Trips and alerts (Example 3) | Required | N/A (App-only) | `gui/w4-trip/` (trip form, planned, affected after a rule event, notification) | business: Example 3 (Geneva opens tomorrow, Meridian closed by a task rule, Morton stale; `license_missing`), `trip_in_past`, `unknown_person`; acceptance W4 | Real stocking dates and 2025-26 lake seasons | Passed |
| Agent / Infra separation, reset, events, history load | Required | — | — | `node runtime/cli.cjs verify --app apps/creelpass` (50 checks); acceptance "Agent connection ..." and "Reset ..." | — | Passed |
| Dataset coverage 2025-01-01..2026-12-31 | Required | — | — | `node dev/coverage.cjs --check` | `data/evaluation/coverage.json`: 23 of 24 months (January 2026 has no real release, survey or rule change in the scoped waters), 362 distinct dates, real share 0.89 | Passed, gap explained |
| Provenance and spot checks | Required | — | — | — | `data/evaluation/manifest.json`, `dataset.json`, `data/spot-check.md` (29/30 Register rules, 30/30 pamphlet rules), `data/places.json`, `data/wsr-parse.json`, `data/pamphlet-parse.json` | Passed with listed limits |
| env-real-data evidence (record kinds, labels, report) | Planned in the proposal | — | — | `check_real_data.py` (skill `env-real-data`) | [`data/record-kinds.md`](data/record-kinds.md), [`data/real-data-report.html`](data/real-data-report.html) ([`.md`](data/real-data-report.md)), `data/real-data.json`, `data/labels.json` (1,478 labels: 1,394 real, 10 mixed, 74 synthetic), `data/examples/` (3 drawn records beside their saved source rows) | Passed: every public kind 100% real or mixed, leak scan clean; 3 advisory notes explained |
| Pictures | Planned | — | Maps on water pages and the rules and places pages | — | `gui/public/maps/` (107 USGS Topo images, 3.5 MB); photos not shipped yet | Partly delivered |
| App integrations | None in v1 | — | — | — | — | N/A |

## Commands

```sh
cd apps/creelpass && npm test && npm run example && cd ../..
node runtime/cli.cjs verify --app apps/creelpass --output .artifacts/creelpass.json
node --test apps/creelpass/tests/acceptance.mcp.cjs
python3 apps/creelpass/tests/gui_workflows.py          # writes gui/ screenshots and gui/run.json
node apps/creelpass/dev/coverage.cjs --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/creelpass --dataset data/evaluation/dataset.json \
  --html apps/creelpass/evidence/data/real-data-report.html > apps/creelpass/evidence/data/real-data-report.md
```

`gui/run.json` lists every step in order with its URL, expected and observed result, screenshot, the Infra actions
(clock, events) and the MCP state checks made after the browser writes; it also records browser console errors
(none in the last run).
