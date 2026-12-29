# Hearth App

Hearth is a simulated household environment for physical space, 2D room layouts, furniture/appliance inventory, maintenance lifecycles, resident rules, and budget approval workflows in the PALE benchmark.

## Setup & Start

From the repository root:

```sh
npm install
```

### Run Verification & Tests
```sh
node apps/hearth/tests/business.test.cjs
node runtime/web/host.test.cjs
npm run app:verify -- --app apps/hearth
```

### Run the Web GUI (via Shared Host)
```sh
npm run web -- --app hearth
# or directly:
node runtime/web/server.cjs --app hearth --run web-demo --profile sandbox
```
Open the `#access=<TOKEN>` URL printed by the server.

### Routes
Hearth uses hash routes so direct visits, reloads, and browser Back/Forward preserve the active view:
- `#/overview` — Home Assistant-inspired Overview dashboard with summary chips, Welcome card, and room tile sections
- `#/rooms` — Room list with nested items, door/window/clearance boundaries, and interactive 2D floor plan
- `#/inventory` — Full-width searchable/sortable inventory table with category tabs and status filters
- `#/maintenance` — Appliance maintenance issue table with schedule/resolve actions
- `#/budget` — Budget allocation distribution, totals table, purchase requests, and activity ledger
- `#/residents` — Household residents and spatial/heirloom rules

## Dependencies & Integrations
- **Runtime `dependencies`:** `[]` (standalone; Hearth stores external contact IDs such as `service_contact_id` without requiring cross-app runtime coupling).
- **External Personal Apps (agent-coordinated):** `Calendar 1.3.0` (maintenance appointment scheduling) and `Contacts 1.0.0` (service provider and resident contact details).

## Remaining Work
- End-to-end live cross-app demonstration pairing Hearth (`hearth.schedule_maintenance` storing `service_contact_id`) with `Contacts 1.0.0` (`contacts.list` / `contacts.get`) and `Calendar 1.3.0` (`calendar.create` / `calendar.update`).

## Evidence & Layout Report
- [GUI, Data & Workflow Evidence Index](evidence/README.md)
- [Side-by-Side Layout Report](evidence/layout/report/index.html) (open from a local checkout)
- [History & Dataset Coverage Counter](scripts/count_history.cjs)
