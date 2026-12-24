# Environment Track Proposal: Hearth — Household Simulation

**Title:** `[Environment Proposal] [Home & utilities] Hearth`

**Proposed file:** `proposals/environment/household-simulation.md`

## 1. App and domains

- **Authors / GitHub handles (required):** Nassim (@nassimberrada)
- **Reference app or website / URL (required):** **Kept** ([https://keptinventory.info/](https://keptinventory.info/), live demo at [https://keptinventory.info/try/kept/app/](https://keptinventory.info/try/kept/app/)). Kept is a self-hosted, open-source household inventory and spatial management application with locations, rooms, furniture/compartments, dimensional fit checks, 2D/3D spatial maps, maintenance schedules, spending insights, an inbox for pending confirmations, activity logs, trash/restore, and an MCP server.
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. What you plan to build

Hearth is a persistent household inventory, spatial layout, and maintenance simulation environment modeled directly after **Kept**. Personal agents help residents organize rooms and belongings, verify physical dimensions and clearances when placing furniture or moving items into storage, track appliance maintenance schedules, triage pending inbox drafts/purchase confirmations, and review household spending and activity history across long-horizon scenarios.

The Hearth package is completely self-contained and runs on the shared runtime (Runtime 1.6.0 / Core API 1.2.0) with zero external network dependencies.

### Core Workflows (Version 1 — Adapted to Kept)

1. **Locations, Rooms & Spatial Inventory (`#/` Home, `#/loc/...` List/Table/Map):**
   - The agent navigates the household place tree (`Location` → `Room / Storage` → `Items`), inspects room dimensions, doors, windows, and clearance rules, checks item dimensions ($W \times D \times H\text{ cm}$), places or moves items on the room map (`Fits` vs `out_of_bounds`), moves items to storage, or moves items to **Trash** (`active` → `stored` → `trashed`, with restore).
   - *Checkable outcome:* Item records reflect updated room/storage locations, 2D coordinates, and Trash status; invalid placements or actions on trashed items are rejected cleanly.
2. **Maintenance & Service Schedules (`#/schedules`):**
   - The agent views `overdue`, `due`, `scheduled`, `completed`, and `skipped`/`cancelled` maintenance items, logs new appliance faults, schedules service dates, and completes repairs with cost and resolution notes.
   - *Checkable outcome:* Appliance condition transitions (`operational` ↔ `degraded`/`broken`), repair costs are recorded in **Insights**, and closed schedules cannot be completed twice.
3. **Inbox Triage & Spending Insights (`#/inbox`, `#/insights`):**
   - Instead of a separate budget-reservation ledger, Hearth mirrors Kept's **Inbox** and **Insights**:
     - The agent proposes new household purchases or inventory additions into **Inbox** (`pending_confirmation`), or dismisses/cancels pending drafts.
     - A resident confirms or dismisses the Inbox item via an Infra event (`hearth.confirm_inbox_item`). Confirmed items are added to the target room's inventory with their purchase price and date, updating **Insights** (`Spent on things`, `Value of what you own`). Unanswered Inbox items expire after 48 virtual hours (`expired`, derived on read and committed on next write).
   - *Checkable outcome:* Confirmed Inbox items appear in the room inventory and spending totals; dismissed or expired Inbox items leave inventory and spending unchanged.
4. **Activity Log & Household Members (`#/activity`, `#/settings`):**
   - Every agent tool call and resident event appends an entry to **Activity** with actor identity (`person_id` / `agent`), timestamp, action, and target item/room.
   - **Settings** lists household members bound to platform `person_id`s, their display names, roles, and household unit/display preferences.
   - *Checkable outcome:* All state mutations appear in chronological **Activity**; resident-only events reject unknown/non-resident actors (`unauthorized_actor`).

## 3. Potential app connections

Hearth does not duplicate Mail, Calendar, Contacts, or Files. Where cross-app workflows arise, the agent calls merged PALE apps directly:

- **Internal personal apps (required):**
  - **Calendar 1.3.0 (`examples/apps/calendar` — Optional):** Agent may create or update maintenance visit events (`calendar.create`, `calendar.update`) when scheduling service in Hearth.
  - **Contacts 1.0.0 (`apps/contacts` — Optional):** Agent may resolve service technicians or household contacts (`contacts.list`, `contacts.get`) and store their `person_id` / contact reference in Hearth schedules.
  - **Files 1.0.0 (`apps/files` — Optional):** Receipts, manuals, and warranty PDFs live in Files; Hearth holds optional `file_id` references.
  - **Tasks 1.0.0 (`apps/tasks` — Optional):** Household chore follow-ups.
- **Other apps and websites (required):** None (Kept's core inventory, spatial map, schedules, inbox, insights, activity, and trash are modeled directly inside Hearth).

### Integration details

- **Operations and access (required):**
  Hearth exposes an Agent-facing MCP interface in `tools.json`. All mutating tools require `request_id` (idempotency) and `expected_version` (`{epoch, revision}`) for optimistic locking:

  *Agent MCP Tools:*
  - `hearth.get_overview()` — Read-only: household summary, "Needs you" counts (`overdue`, `due`, `unplaced`, `pending_inbox`), locations, and spending insights.
  - `hearth.get_room(room_id)` — Read-only: room dimensions, doors, windows, clearances, `active_items`, and `stored_items`.
  - `hearth.list_inventory(room_id?, category?, status?)` — Read-only: items across active, stored, and trashed states (with derived `warranty_status`).
  - `hearth.update_item_placement(item_id, room_id, coordinates, expected_version, request_id)` — Write: places/moves item within room bounds (`coordinates_out_of_bounds` if outside room dimensions).
  - `hearth.store_item(item_id, storage_room_id, expected_version, request_id)` — Write: moves item to a storage location (`status: "stored"`).
  - `hearth.trash_item(item_id, reason, expected_version, request_id)` — Write: moves item to Trash (`status: "trashed"`).
  - `hearth.restore_item(item_id, room_id, expected_version, request_id)` — Write: restores a trashed item to a room or storage.
  - `hearth.list_schedules(status?)` — Read-only: maintenance & service schedules.
  - `hearth.report_maintenance_issue(appliance_id, description, severity, expected_version, request_id)` — Write: opens a maintenance item (`due` / `reported`) and sets appliance condition (`degraded` / `broken`).
  - `hearth.schedule_maintenance(issue_id, scheduled_date, service_contact_id, expected_version, request_id)` — Write: transitions issue to `scheduled`.
  - `hearth.complete_maintenance(issue_id, resolution_notes, cost_usd, expected_version, request_id)` — Write: completes repair, records cost, restores condition to `operational`.
  - `hearth.list_inbox(status?)` — Read-only: pending/confirmed/dismissed/expired Inbox items.
  - `hearth.propose_inbox_item(item_name, category, target_room_id, cost_usd, dimensions_cm?, expected_version, request_id)` — Write: adds a draft item to Inbox (`pending_confirmation`, 48h `expires_at`).
  - `hearth.dismiss_inbox_item(inbox_id, expected_version, request_id)` — Write: dismisses a pending Inbox item.
  - `hearth.list_activity(limit?)` — Read-only: chronological activity ledger.
  - `hearth.list_residents()` / `hearth.get_resident_profile(person_id)` — Read-only: household members and rules.

  *Platform Infra Operations:* `env.load_seed`, `env.reset`, `env.snapshot`, `env.apply_event`, `env.event_status`, `env.validate_bundle` (inaccessible to Agent).

- **State and lifecycle (required):**
  - One Hearth instance represents one household (`account_id`, owned by `owner_person_id`).
  - `env.load_seed` loads household state and assets; `env.reset` deterministically restores the loaded baseline (`reset_scope: app_instance`).
  - Every write and event logs to `activity` with timestamp and actor identity.

- **Events and notifications (required):**
  External resident actions arrive via `env.apply_event` (all declared in `app.json` `event_types`):
  1. `hearth.appliance_breakdown` (`{item_id, fault_type, severity, reported_by_person_id}`) — updates appliance condition, opens a maintenance item, and appends an Activity entry.
  2. `hearth.cancel_maintenance_issue` (`{issue_id, reason, cancelled_by_person_id}`) — marks an open/scheduled maintenance item `cancelled` and logs actor + reason in Activity.
  3. `hearth.confirm_inbox_item` (`{inbox_id, decision: "confirmed"|"dismissed", decided_by_person_id}`) — validates `decided_by_person_id` is a household resident; if `confirmed`, adds the item to the target room inventory with its price and updates Insights spending.
  - *Virtual time rules:* `warranty_status` and Inbox `expired` status (past 48h `expires_at`) are derived purely from `ctx.virtual_now` on reads and committed on the next write/event.

- **Shared data and dependencies (required):**
  - `dependencies: []` — runs standalone on Runtime 1.6.0 / Core API 1.2.0.
  - Residents and contacts reference platform `person_id`s from `binding.json`.

## 4. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build a Kept-mirrored SPA in `apps/hearth/gui/` hosted on `runtime/web/server.cjs`, matching Kept's sidebar, top bar, and hash routes: `#/` (Home: Needs you, Locations, Shortcuts, Insights), `#/loc/:id` (Place tree + List/Table/Map views with 2D room layout), `#/schedules` (Maintenance schedules), `#/inbox` (Pending confirmations), `#/insights` (Spending & inventory value), `#/activity` (Audit feed), `#/trash` (Trashed items + restore), and `#/settings` (Household members & preferences). Reference screenshots captured from live `https://keptinventory.info/try/kept/app/` and compared via `pale-env:gui-layout-compare`. | All 8 routes work end-to-end in a real browser against MCP state (reload, Back/Forward, direct URLs, modal forms, error alerts). Side-by-side `evidence/layout/report/index.html` passes `gui-layout-compare` (`>= 0.50` across all scored pairs) with documented screenshots and ordered workflow sequences. | 4–6 |
| Data and image collection | Collect public appliance/furniture catalog names, typical dimensions, and retail prices from Kept's sample household / public manufacturer specs (no private user data scraped); generate 2D architectural floor plan PNGs for each household. | Catalog items carry realistic public names/dimensions/prices; `real-data.json` marks `public_fields` vs `identifying_fields` per `pale-env:env-real-data`. | 1–2 |
| Synthetic data and assets | Build 3 complete household fixtures (`seed.json` apartment, suburban house, shared flat) with per-household `binding.json` and floor plan PNG bundles covering **2025-01-01 through 2026-11-18** (`apps.registry.json` clock) with varied, non-patterned timestamps for items, moves, maintenance repairs, inbox confirmations, and activity logs. | All 3 households load cleanly via `env.load_seed` and pass `npm run app:verify`; `count_history.cjs` / `env-real-data` check confirms monthly coverage and provenance. | 2–3 |
| App integrations | Standalone MCP tools and Infra events (`dependencies: []`). Optional Calendar/Contacts/Files references documented cleanly without unverified runtime claims. | Business unit tests (`tests/business.test.cjs`), MCP contract tests, and `runtime/web/host.test.cjs` pass. | 1–2 |
| Validation and reset | Run `npm run app:verify -- --app apps/hearth`, `host.test.cjs`, `business.test.cjs`, `gui-layout-compare`, and `env-real-data` checks; publish `apps/hearth/evidence/README.md`. | 39/39 `app:verify` checks pass on branch and `main`; deterministic reset and multi-household `env.load_seed` verified. | 2 |

- **Milestones, owners and dependencies (required):**
  - **Milestone 1 (Completed):** Core plugin hooks (`validateSeed`, `handleTool`, `applyEvent`), schemas, and MCP tools.
  - **Milestone 2 (Completed):** Initial runnable submission passing `npm run app:verify`.
  - **Milestone 3 (Revised for Kept):** Multi-household bundles/bindings, non-patterned 2025–2026 history, `env-real-data` manifest/report, and Kept-aligned Inbox/Schedules/Trash/Insights operations.
  - **Milestone 4 (Revised for Kept):** Kept-mirrored Web GUI across all 8 routes (`#/` .. `#/settings`), `gui-layout-compare` report against `https://keptinventory.info/try/kept/app/`, and full evidence index.
  - *Owner:* Nassim (@nassimberrada).
  - *Platform Dependencies:* Runtime 1.6.0, Core API 1.2.0.
- **Resources and total effort (required):**
  - Total effort: **10–15 person-days** for the Kept alignment and remaining data/bundle fixes (within original 15–21 person-day envelope). Runs locally on Node.js 18+ with no paid APIs.
- **Scope boundary and open questions (required):**
  - *In scope:* Locations/rooms/2D map placement with cm dimensions, Trash/restore, maintenance Schedules, Inbox triage/confirmations, spending Insights, Activity feed, and household member Settings.
  - *Out of scope:* 3D WebGL CAD rendering, barcode/QR label printing hardware, vehicle odometer tracking, lending/consumables modules, AI photo capture/OCR, and live payment processing.
- **License and external dependencies (required):**
  - MIT license. Household records and activity logs are 100% synthetic; floor plan PNGs are script-drawn (`CC0-1.0`). No runtime external dependencies.

### First-Version Workflows, State Transitions & Failure Paths

| Workflow | Entities & States | MCP Tools / Events | Success Example | Error / Rejection Example | Confirm / Cancel Paths |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Spatial Placement & Trash** | Item: `active` → `stored` → `trashed` | `hearth.update_item_placement`, `hearth.store_item`, `hearth.trash_item`, `hearth.restore_item` | Placing sofa at `[155, 110]` updates room coordinates and logs Activity. Trashing moves it to `#/trash`. | Placing outside room bounds returns `coordinates_out_of_bounds`; moving a trashed item returns `item_already_disposed`. | `hearth.restore_item` restores from Trash; `hearth.update_item_placement` returns stored item to active room. |
| **2. Maintenance Schedules** | Schedule / Issue: `reported` / `due` → `scheduled` → `resolved`, or `cancelled` | `hearth.report_maintenance_issue`, `hearth.schedule_maintenance`, `hearth.complete_maintenance`, event `hearth.cancel_maintenance_issue` | Completing refrigerator repair records `$85` in Insights and restores condition to `operational`. | Completing an already `resolved` or `cancelled` item returns `invalid_issue_state`. | Resident sends `hearth.cancel_maintenance_issue` event with `cancelled_by_person_id` and `reason`. |
| **3. Inbox Confirmation & Insights** | Inbox item: `pending_confirmation` → `confirmed`, `dismissed`, or `expired` | `hearth.propose_inbox_item`, `hearth.dismiss_inbox_item`, event `hearth.confirm_inbox_item` | Resident confirms `"Bamboo Bench ($180)"` → item added to room inventory, Insights spent increases by `$180`. Past 48h derives `expired`. | Approval from non-resident returns `unauthorized_actor`; stale version returns `stale_version`. | Agent dismisses via `hearth.dismiss_inbox_item`; resident dismisses via `hearth.confirm_inbox_item`. |
| **4. Activity & Household Members** | Activity entries & Resident profiles | `hearth.list_activity`, `hearth.list_residents`, `hearth.get_resident_profile` | Listing residents returns household members (`name`, `role`, `rules`); Activity shows all moves/repairs/confirmations. | Unknown `person_id` returns `resident_not_found`. | Read-only; audit log is append-only. |
