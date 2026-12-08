# Trailhead Parks & Rec (`apps/trailhead-rec`)

Trailhead Parks & Rec is a standalone, resettable synthetic PALE Environment package for municipal parks and recreation program registration, 24-hour waitlist offers, household roster/pass management, and athletic court reservations.

## Local setup & verification

Requires Node.js >= 18 and no external runtime services or paid APIs.

```bash
# 1. Standalone unit tests, local event example, and 24-month coverage audit
cd apps/trailhead-rec
npm test
npm run example
npm run coverage

# 2. Official PALE runtime verification (from repo root)
cd ../..
npm run app:verify -- --app apps/trailhead-rec

# 3. Real MCP, Mail integration & 4-view Web Host test
node apps/trailhead-rec/examples/mail-integration.cjs

# 4. Launch the 4-view Web GUI directly via PALE shared Web Host
cd apps/trailhead-rec
npm run web
```

When launching via `node runtime/web/server.cjs --app trailhead-rec --registry <registry.json> --profile sandbox` with a custom registry, ensure the registry's `initial_time` matches `fixtures/clock.json` (`2026-11-18T12:00:00+00:00`).

## Implementation notes & proposal alignment

- **Operations & state mapping:**
  - `trailhead-rec.enrollment.transfer`: transfers an `enrolled` registration to another open program, enforces duplicate-enrollment and eligibility checks, settles fee delta against `household_credit_cents`, and marks the prior record `transferred`.
  - `trailhead-rec.court.booking.modify`: reschedules a `confirmed` court booking to another open future slot while enforcing `free_cancel_cutoff_at` (rejecting post-cutoff rescheduling with `cancellation_window_closed` so reschedule-then-cancel cannot bypass forfeiture).
  - Refund policy on `trailhead-rec.enrollment.withdraw`: 100% credit before `full_refund_cutoff_at` (or during `penalty_free_until`), 50% before `partial_refund_cutoff_at`, and 0% thereafter.
- **Asset warning & Infra registration boundary:** `assetWarning` reads through `ctx.assets.read()` and flags `ASSET_MISSING` only on `err.code === 'unavailable'` (declared asset, missing bytes). When `runtime/registrations/trailhead-rec.json` is not yet registered by Infra, `not_available` returns `null` rather than false-positiving on ready cards; adding `{"rec_record": "trailhead-rec.program.get"}` under `runtime/registrations/` requires Infra review.
- **4-view Web GUI:** Built on PALE's shared Host stylesheet classes (`.app-shell`, `.sidebar`, `.toolbar`, `.workspace`, `.collection`, `.record`, `.detail`, `.tag`, `.metadata-line`) with human-readable labels/dates/badges, active household member picker, pass selector, and inline transfer/reschedule controls.
- **Full-window 24-month dataset:** `fixtures/full-window.json` (manifest `contribution/dataset.full-window.json`) covers all 24 months (`2025-01` through `2026-12`) with multi-season 2025 and 2026 pricing; run `npm run coverage` for the reproducible UTC monthly/source audit.
- **Visual comparison evidence:** See [`evidence/README.md`](evidence/README.md) for paired municipal parks-and-rec reference captures and implemented Web Host walkthrough captures.
