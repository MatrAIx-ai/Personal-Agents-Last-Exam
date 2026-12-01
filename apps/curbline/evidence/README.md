# Curbline delivery evidence

Delivery evidence index for PR #169, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) (policy merged 2026-11-25 in #248/#260, agreed as added delivery work for this already approved proposal).

- **Scope:** the approved scope is MCP only (proposal §3, "Integration details", line 220; review D3.3). There is no GUI, so no reference or implementation screenshots are required.
- **Pinned versions:** Curbline 1.0.0; public runtime 1.6.0 (Core API 1.2.0); Mail 1.3.0 and Messaging for the integration example only.
- **Reproduce everything:** see the commands below. Without a full checkout, set `PALE_RUNTIME_ROOT` to the public `runtime/` directory and `PALE_MAIL_ROOT` to a Mail 1.3.0 package. A missing runtime or Mail fails the integration run, it is never skipped.

```sh
cd apps/curbline
npm test             # App-only business tests
npm run check        # generated contracts, fixtures and coverage report have not drifted
npm run coverage     # recount the dataset coverage (evidence/coverage.md)
npm run integration  # runtime checks and Curbline → Messaging → Mail through real MCP processes
cd ../.. && npm run app:verify -- --app apps/curbline --output .artifacts/curbline.json
```

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Quote and book | Required; Curbline 1.0.0 | N/A, MCP only | `rides.quote` → `bookings.create`; expired, stale and altered tokens; alternatives | `Row 1`, `W1 booking errors`, `W1 no_vehicle_for_requirements…`, `W1 a reused token…` (`npm test`); `curbline.bookings.create` repeated `request_id` (`tests/runtime.integration.cjs`) | One hold per booking in the ledger | N/A | Passed |
| 2. Change and cancel | Required | N/A, MCP only | `preview_change` → `update`; `preview_cancel` → `cancel` | `Row 4` (three tests), `Row 3: cancelling at 22:30…` | Hold re-authorized or released | N/A | Passed |
| 3. Flight-linked pickups | Required | N/A, MCP only | `flight.status_changed` events; `set_flight`; `confirm_adjustment`; lapse | `Row 2` (three tests), `Row 3`, `W3` (five tests); `stale_version` after an event and the lapse after `env.advance_time` (runtime integration) | N/A | N/A | Passed |
| 4. Riders and sharing | Required | N/A, MCP only | `shares.create` / `revoke` / `list`; rider and sharee notifications | `Row 7`, `W4` (two tests) | See the Mail row | N/A | Passed |
| 5. Trip day | Required (Infra events only) | N/A, MCP only | Dispatch and trip events, selectors, no-ops | `Row 5`, `Row 6`, `W5` (three tests) | Wait and no-show fees in the ledger | N/A | Passed |
| 6. Payments, receipts, tips and support | Required | N/A, MCP only | `receipts.get`, `trips.tip`, `trips.set_expense`, `support.open`; `support.resolved`, `payment.refund_settled` | `Row 8`, `W6 tips, expense profile and support eligibility` | `refund_pending → refunded` ledger entries | N/A | Passed |
| MCP contract and permissions | Required; runtime 1.6.0 | N/A | 12 Agent reads, 10 Agent writes; `env.*` Infra only | `npm run app:verify -- --app apps/curbline` (56 checks, `business` and `event-example` stages); also with `--with examples/apps/mail` | N/A | N/A | Passed |
| Mail delivery (`channel.email`) | Delivered optional connection; Mail 1.3.0, Messaging, wire schema `urn:pale:email-message:2` (byte-identical copy, tested) | N/A | `src/publisher.cjs` `deliver()` reads `pending_delivery` from an Infra snapshot, publishes through each recipient's own router, records `notification.delivery_recorded` | `examples/mail-integration/run.cjs` (`npm run integration`); `Mail row` business tests | Three Mail instances, each with its own router configuration, `receiver_state_namespace` and grant. (1) Maya's and Jon's inboxes each hold only their own message, with committed router receipts, and the `mail.get` body equals the notification body. (2) A republish returns `duplicate: true` and the inbox is unchanged. (3) Without Ava's grant: `recipient_not_authorized`, her inbox is empty, her notifications are `delivery_failed`, and the others are delivered. (4) Ava's `status` messages have no vehicle, ETA or fare. | N/A | Passed. Receiver delivery is shown; recipient confirmation is out of scope. In a task run, the scenario script calls the adapter between turns (README, Mail delivery). |
| Resets and time | Required | N/A | `env.reset` twice; `env.advance_time` | `tests/runtime.integration.cjs` | Byte-identical data and virtual time | N/A | Passed |
| Dataset coverage 2025-01-01 to 2026-12-31 | Required (policy §3); `examples/packs/dataset.json`, `curbline-scenario-packs` 2.0.0, all synthetic, produced by replaying a seeded plan through Curbline's tools and events (`scripts/packs.cjs`) | N/A | `npm run build`, `npm run coverage`; other clocks: `node scripts/pack-at.cjs <pack> <virtual_now> <out_dir>` | `dataset:`, `fixtures:`, `packs:` (realism checks from the 2026-11-30 review) and `pack-at:` business tests; every pack loaded with `env.load_seed` and read back through `curbline.bookings.list` (runtime integration) | Seed files and their sha256 in [`coverage.md`](coverage.md) | [`coverage.md`](coverage.md), [`coverage.json`](coverage.json) | Passed: every month has records. December 2026 is partial because the packs' `virtual_now` is 2026-12-03. |
| Human review of realism and wording | Required by `dataset.json` review | N/A | A second person reads the sample fares and fees in [`coverage.md`](coverage.md#representative-content) and the notification wording from `npm run example` and the Mail example | N/A | N/A | N/A | **Pending:** the result will be recorded in both `dataset.json` files |
| GUI | Not in the approved scope | N/A | N/A | N/A | N/A | N/A | N/A: MCP only |
