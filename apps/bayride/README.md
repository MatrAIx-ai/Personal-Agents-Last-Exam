# BayRide (`apps/bayride`)

BayRide is an independent, simulated Greater Boston transit companion environment for PALE (`app_id: "bayride"`, tools `bayride.*`, events `bayride.*`). It is grounded in real 2025 to 2026 Greater Boston routes, stations, schedules, fare policies, and service alerts from the MBTA V3 Public API and MassDOT Open Data Portal, paired with private synthetic rider cards, passes, tap history, mobile tickets, alert subscriptions, and fare claims.

BayRide is not affiliated with or endorsed by the MBTA or MassDOT. Public transit data are provided under the MassDOT Developers License Agreement with credit to MassDOT / MBTA, and all maps and station photographs come from Wikimedia Commons under Creative Commons licenses listed in [NOTICE](NOTICE).

## Quick start and verification

Requires Node.js >= 18 and zero external runtime services or paid APIs.

```bash
# 1. Standalone unit tests and local dynamic-event example
cd apps/bayride
npm test
npm run example

# 2. Official PALE runtime verification from repository root
cd ../..
node runtime/cli.cjs verify --app apps/bayride
node runtime/cli.cjs verify --app apps/bayride --with examples/apps/mail

# 3. End-to-end Mail integration via Messaging Router + examples/apps/mail
node apps/bayride/examples/mail-integration.cjs

# 4. Launch Web GUI via PALE Web Host
node runtime/web/server.cjs --app apps/bayride
```

## Implemented scope

- **25 Agent MCP tools (`tools.json`):** 10 read-only lookup tools (`route.search`, `stop.search`, `schedule.get`, `alert.list`, `fare.lookup`, `card.list`, `trip.history`, `ticket.list`, `subscription.list`, `claim.list`) and 15 idempotent write tools with `expected_version` concurrency checks (`subscription.create/update/delete`, `card.add_value/freeze/unfreeze/replace_and_transfer`, `pass.schedule/cancel`, `ticket.purchase/activate/void`, `claim.submit/update/withdraw`).
- **4 Infra event handlers (`schemas/events.schema.json`):** `bayride.alert.published`, `bayride.alert.cleared`, `bayride.trip.recorded` with `card_selector: "active_card"` and `fare_error: true` support, and `bayride.claim.decided` with `match_by` dynamic selectors (`trip_id` or `charge_date`/`route_id`/`stop_id`).
- **Dated MBTA fare rules and BayRide App rules (`src/common.cjs`):** Pre-pilot vs. Fall Fare Pilot (`2026-09-01` to `2026-12-31`) transfer and Express Bus pricing, June to November 2026 50% off Commuter Rail Zones 1 to 10 monthly pass promotion returning to standard pricing in December 2026, `17:00 America/New_York` 22nd-of-prior-month Auto-pay signup/switch cutoff, 15th-to-14th non-Auto-pay pass window, clock-only pass and ticket lifecycles, `$100.00` wallet cap, and 24-hour unactivated ticket void window.
- **Send-only `channel.email` integration (`src/publisher.cjs`):** CloudEvents 1.0 `urn:pale:email-message:2` / `urn:pale:email-payload:1` verified against `examples/apps/mail` `1.3.0`.

## Delivery evidence

- **GUI comparison, Chromium walkthrough, and trace:** [evidence/README.md](evidence/README.md), [evidence/browser-trace.json](evidence/browser-trace.json), and [evidence/layout/report/index.html](evidence/layout/report/index.html).
- **Real-data provenance and automated checker report:** [evidence/data/record-kinds.md](evidence/data/record-kinds.md), [evidence/data/real-data-report.md](evidence/data/real-data-report.md), and [evidence/data/real-data-report.html](evidence/data/real-data-report.html).
- **24-month dataset coverage report:** [evidence/coverage-report.json](evidence/coverage-report.json).
