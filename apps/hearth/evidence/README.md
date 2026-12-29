# Hearth GUI, Dataset & Verification Evidence

- **App:** `hearth` (`1.0.0`)
- **Host:** `runtime/web/server.cjs` (`pale-public-app-examples@1.6.0`, Core API `1.2.0`)
- **Target Clock:** `2026-11-18T09:00:00-08:00` (`apps.registry.json` and `fixtures/clock.json`, timezone `America/Los_Angeles`)
- **Layout comparison report (open from checkout):** [evidence/layout/report/index.html](layout/report/index.html)
- **Layout run details:** [evidence/layout/README.md](layout/README.md)

## 1. GUI Workflow Index & Reference Comparison

| Workflow | Route | Reference (`demo.home-assistant.io`, 2026-12-19) | Candidate Screenshot | Layout Score | Notes |
| --- | --- | --- | --- | --- | --- |
| Overview Dashboard | `#/overview` | `#/lovelace/home` | [shots-app/overview](layout/shots-app/) | `N/A` (Shadow DOM) | 56px top bar with `+`, `🔍`, `⚠`, `↻`; 3+ summary chips; Welcome card; 3-column room sections with distinct item icons, full item names, and human-readable states. |
| Rooms & 2D Floor Plan | `#/rooms` | `N/A` (`#/config/areas/dashboard` opens empty in HA Demo) | [shots-app/rooms](layout/shots-app/) | `N/A` | Left pane lists rooms + nested items (`Category · Location · Dimensions`); right pane displays doors, windows, clearances, and 2D floor plan with Move/Store/Dispose actions. |
| Inventory | `#/inventory` | `#/config/devices/dashboard` | [shots-app/inventory](layout/shots-app/) | `N/A` (Shadow DOM) | Full-width table with category tabs (`All Items`, `Furniture`, `Appliances`, `Decor`), status filter, row-count search, sort selector, human room names, and row actions. |
| Maintenance | `#/maintenance` | `N/A` (`#/config/repairs` opens empty in HA Demo) | [shots-app/maintenance](layout/shots-app/) | `N/A` | Full-width table showing issue, appliance name, severity, status, reporter name, formatted date, repair cost, and Schedule/Resolve actions for open issues only. |
| Budget & Purchases | `#/budget` | `#/energy` | [shots-app/budget](layout/shots-app/) | `N/A` (Shadow DOM) | Top sub-tabs (`Summary`, `Purchases`, `Activity Ledger`), segmented budget distribution bar, totals table, purchase request table with Cancel action, and full actor/timestamp activity ledger. |
| Residents & Rules | `#/residents` | `#/config/person` | [shots-app/residents](layout/shots-app/) | `N/A` (Shadow DOM) | Top sub-tabs (`Residents`, `Household Rules`), left explanation card, right resident list loaded from `hearth.get_property` with initials avatars, human names, and rules. |

## 2. Ordered Workflow Sequences (Browser + MCP)

1. **Spatial Placement & Storage (`#/rooms`, `#/inventory`)**
   - *Start:* Select `Living Room` in `#/rooms` (or open `#/inventory`), showing `Grandfather's Mid-Century Leather Armchair` at `[50, 60] cm`.
   - *Action:* Click **Move item** → modal opens pre-filled with `item_id`, `room_id`, `coordinates` → enter `120, 80` and submit.
   - *Outcome:* `hearth.update_item_placement` commits (`epoch`/`revision` increments), status banner confirms `"Move item committed."`, nested list and 2D floor plan update, and `hearth.get_room` over MCP returns the updated coordinates. Reloading `#/rooms` preserves the route and updated state.
   - *Storage/Disposal & Error:* Clicking **Move to storage** moves an item to `Basement Storage Locker` (`status: "stored"`, `coordinates: null`). Disposing an item and attempting to move or report an issue on it returns `item_already_disposed` in the modal error alert without mutating state.
2. **Purchase Request, Approval & Cancellation (`+` → `#/budget`)**
   - *Start:* Click `+` in the top bar (available budget `$1,650.00`).
   - *Action:* Submit `"Bamboo Entryway Bench"`, `furniture`, `Living Room`, `$180`.
   - *Outcome:* `hearth.request_purchase` creates a `pending_approval` purchase, navigates to `#/budget`, reserves `$180.00` (available drops to `$1,470.00`), and shows the **Cancel** button. Clicking **Cancel** calls `hearth.cancel_purchase`, sets status to `cancelled`, and releases `$180.00`. Over-budget requests fail with `budget_exceeded`. Non-resident `hearth.purchase_approval` Infra events fail with `unauthorized_actor`. Past-expiry reads (`hearth.get_property`) derive `expired` and release `budget.reserved` without mutating stored state.
3. **Maintenance Lifecycle (`⚠` / `#/inventory` → `#/maintenance`)**
   - *Start:* Click **Report** on an active/stored appliance (disposed appliances are excluded from the dropdown and rejected by `hearth.report_maintenance_issue`).
   - *Action:* Submit `"Compressor humming"`, `minor`.
   - *Outcome:* Issue appears in `#/maintenance` (`Reported`), appliance condition updates to `Degraded`. Clicking **Schedule** → enter date and service contact → status becomes `Scheduled`. Clicking **Resolve** → enter notes and cost → status becomes `Resolved`, appliance returns to `Operational`, and closed rows show `Closed` with no empty action band.

## 3. Dataset Coverage & Provenance (`2025-01-01` through `2026-11-18`)

All Hearth records and floor plan PNGs are **100% synthetic** (`contribution/dataset.json`), authored for three distinct households (`fixtures/seed.json`, `fixtures/seeds/household_suburban_house.json`, `fixtures/seeds/household_shared_flat.json`) with matching bindings and PNG floor plans (`fixtures/assets/`):
- `inventory` (32–32–30 items per household): synthetic furniture/appliance/decor items with varied 2025–2026 `created_at` timestamps.
- `purchases`: synthetic purchase proposals (approved, denied, cancelled, expired).
- `maintenance_issues`: synthetic appliance faults and repairs.
- `history`: synthetic monthly resident/agent activity logs covering every month from `2025-01` through `2026-11` up to the `2026-11-18` clock.

Reproduce the per-month and per-kind counts from the repository root:
```sh
node apps/hearth/scripts/count_history.cjs
```

## 4. Verification Commands
```sh
node apps/hearth/tests/business.test.cjs
node runtime/web/host.test.cjs
npm run app:verify -- --app apps/hearth
```
