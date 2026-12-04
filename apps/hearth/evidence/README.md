# Hearth GUI & Verification Evidence

- **App:** `hearth` (`1.0.0`)
- **Host:** `runtime/web/server.cjs` (`pale-public-app-examples@1.6.0`)
- **Layout comparison report (open from checkout):** [evidence/layout/report/index.html](layout/report/index.html)
- **Layout run details:** [evidence/layout/README.md](layout/README.md)

## GUI Workflow Index

| Workflow | Reference | Candidate Screenshot | Layout Score | Notes |
| --- | --- | --- | --- | --- |
| Overview Dashboard | `https://demo.home-assistant.io/#/lovelace/home` (2026-12-04) | [shots-app/overview](layout/shots-app/) | `N/A` (unscored: Home Assistant Demo uses Shadow DOM) | Matches Home Assistant's 56px top bar, collapsible icon rail, centered summary chips, Welcome card, and 3-column section grid of 2-column tile cards (`3 × 397 px`). |
| Rooms & 2D Floor Plan | `N/A` (Hearth-specific 2D spatial floor plan) | [shots-app/rooms](layout/shots-app/) | `N/A` | Left pane lists rooms with nested active items (`Category · [x, y] cm · W×D×H cm`); right pane renders the scaled 2D floor plan and placement/storage/disposal actions. |
| Inventory | `N/A` | [shots-app/inventory](layout/shots-app/) | `N/A` | Status/category filters, searchable item list, heirloom/warranty tags, and Move/Store/Dispose/Report actions. |
| Maintenance | `N/A` | [shots-app/maintenance](layout/shots-app/) | `N/A` | Issue list with severity/status and Schedule repair / Resolve issue modals. |
| Budget & Purchases | `https://demo.home-assistant.io/#/energy` (2026-12-04) | [shots-app/budget](layout/shots-app/) | `N/A` (unscored: Home Assistant Demo uses Shadow DOM) | Lists all purchase requests (approved, denied, pending, cancelled), household budget cap/spent/reserved/available ledger, and New/Cancel purchase actions. |
| Residents & Rules | `N/A` | [shots-app/residents](layout/shots-app/) | `N/A` | Displays resident roles and household/heirloom spatial constraints. |

## Verification Commands
```sh
node apps/hearth/tests/business.test.cjs
node runtime/web/host.test.cjs
npm run app:verify -- --app apps/hearth
```
