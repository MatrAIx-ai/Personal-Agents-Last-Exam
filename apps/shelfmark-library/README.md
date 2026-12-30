# ShelfMark Public Library (`shelfmark-library`)

Resettable synthetic municipal public-library environment for PALE (`core_api_version: 1.2.0`, runtime `1.6.0`).

## Scope

- **Multi-branch catalog (`branches[]`, `titles[]`):** 4 municipal branches, 24 titles across 6 formats (`print`, `large_print`, `audiobook`, `ebook`, `museum_pass`, `library_of_things`), per-branch copy statuses, hold-queue depth, and branch map / cover assets (including one declared missing asset on `br-harbor` that surfaces `ASSET_MISSING` via `ctx.assets.read()`).
- **Managed household cards (`managed_cards[]`):** One bound parent account (`acct-maya`) managing parent and linked child library cards (`card-maya`, `card-leo`, `card-nora`) with explicit fine-block thresholds (`block_threshold_cents`, `card_status: active | blocked_fines`). Disputed fines remain counted toward the block threshold until library review waives them via `fine.dispute_decided`.
- **Holds, loans, fines, and study rooms:** 20 `shelfmark-library.*` Agent tools and 8 Infra events (`hold.ready_for_pickup`, `hold.checked_out`, `loan.returned`, `loan.queue_pressure`, `fine.assess`, `fine.dispute_decided`, `branch.closure`, `room_booking.no_show`).
- **Virtual time:** `fixtures/clock.json` sets `initial_time: "2026-11-18T09:00:00-05:00"`. Reads derive `effective_status` (`expired` holds, auto-resumed `queued` holds, `overdue` loans) from `ctx.virtual_now` without mutating state; subsequent writes or Infra events commit due transitions. `env.advance_time` never mutates records or dispatches Mail.
- **Outbound Mail integration (`src/publisher.cjs`):** Outbound `channel.email` notices (hold ready, branch closure, fine payment receipt) are published **explicitly by the harness or Task after a local commit** via `src/publisher.cjs` and the Messaging router (`runtime/messaging/service.cjs`) targeting `examples/apps/mail` (`v1.3.0`). Advancing virtual time or running an Agent tool never triggers Mail automatically.
- **Web GUI (`pale.web`):** Patron-facing 4-view library portal (`Catalog`, `Holds & Loans`, `Cards & Fines`, `Study Rooms & Passes`) hosted by `runtime/web/server.cjs`, backed solely by Agent MCP tools, with human-readable dates/amounts/names, per-branch copy status, book/item cover display, LibCal-style room availability grid, payment previews, cancellation confirmations, lost-response idempotent retry, and responsive 390px layout.

## Delivery Evidence & Full-Window Dataset

- **GUI comparison, real Chromium workflow sequences (desktop 1280×900 & mobile 390×844):** [evidence/README.md](evidence/README.md) (reproducible via `node apps/shelfmark-library/examples/browser-evidence.cjs`).
- **Datasets (kept explicitly distinct):**
  - `fixtures/minimal.json` (`contribution/dataset.json`): 56-record default seed (60.7% real public Open Library & Boston Public Library records + 39.3% synthetic private patron records) used by unit tests and `app:verify`.
  - `fixtures/full-window.json` (`contribution/dataset.full-window.json`): 518-record full-window evaluation corpus (60.2% real public Open Library & Boston Public Library records + 39.8% synthetic private patron records) spanning `2025-01-01` through `2026-11-17` (up to the `2026-11-18T09:00:00-05:00` clock with zero future leakage), verified via `node apps/shelfmark-library/examples/coverage-report.cjs`.

## Verification

```bash
npm test
npm run example
npm run integration:mail
node examples/coverage-report.cjs
```
