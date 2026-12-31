# PalePay — Person-to-Person Payments Environment App

**PalePay** (`apps/palepay`, version `1.0.0`, Core API `1.2.0`) is an independently branded, resettable PALE Environment App for paying, requesting, and splitting money between people (modeled on `venmo.com`). It ships with 30 Agent-facing MCP tools, 10 Infra incoming events, ledger-derived USD balances, exact-preview live confirmation and scripted user approvals, optional Mail 1.3.0 notifications, a full 2025–2026 evaluation dataset with a history cutter, 16 openly licensed non-person profile pictures, and an interactive 8-page web GUI over the Host MCP bridge.

## Quick Start & Verification Commands

All App-only business tests run standalone with Node.js 18+ and zero external dependencies. Real MCP, Mail 1.3.0, and Playwright GUI tests run from the repository root (`npm ci --ignore-scripts` installs the pinned Playwright package).

### 1. Standalone App Tests & Walkthrough
```sh
cd apps/palepay
npm test                 # 22 business & regression tests across all 6 workflows, approvals, events, ledger & Mail builder
npm run example          # End-to-end walkthrough of all 6 workflows + scenario event
```

### 2. Public Runtime Verification & Real MCP Checks
From the repository root:
```sh
npm run app:verify -- --app apps/palepay --output apps/palepay/evidence/runs/app-verify.json
node apps/palepay/tests/mcp.cjs --output apps/palepay/evidence/runs/mcp-boundaries.json
```

### 3. Optional Mail 1.3.0 Integration (Real Messaging Router)
From the repository root:
```sh
node apps/palepay/tests/mail-delivery.cjs --output apps/palepay/evidence/runs/mail-delivery.json
```

### 4. Evaluation Dataset (2025-01-01 to 2026-12-31), Coverage & Provenance
From the repository root:
```sh
node apps/palepay/scripts/generate-dataset.cjs
node apps/palepay/scripts/coverage-report.cjs
node apps/palepay/scripts/sync-provenance.cjs --check
node apps/palepay/scripts/cut-history.cjs --at 2026-06-15T12:00:00-07:00
node --test apps/palepay/tests/dataset.test.cjs
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/palepay --html apps/palepay/evidence/data/real-data-report.html > apps/palepay/evidence/data/real-data-report.md
```

### 5. Interactive Web GUI & Real-Browser Playwright Tests
From `apps/palepay`:
```sh
npm run test:gui         # Web Host CSP/auth/bridge tests + Playwright browser & responsive design tests (minimal & eval seeds, 390/768/1280px)
npm run gui:demos        # Regenerate 26 ordered workflow screenshots across 9 sequences (wf1–wf8 + wf9-stale-version) in evidence/demos/
```

To launch the GUI interactively on the public Web Host, point `runtime/web/server.cjs` at a registry file referencing `apps/palepay` (see `gui/README.md`).

## Workflows & Tool / Event Coverage

### 30 Agent-Facing MCP Tools (`tools.json`)
- **Reads (12):** `palepay.people.search`, `palepay.people.get`, `palepay.friends.list`, `palepay.activity.list`, `palepay.activity.get`, `palepay.requests.list`, `palepay.splits.list`, `palepay.splits.get`, `palepay.balance.get`, `palepay.transfers.list`, `palepay.settings.get`, `palepay.approvals.list`
- **Writes (18):** `palepay.friends.add`, `palepay.friends.remove`, `palepay.people.block`, `palepay.people.unblock`, `palepay.payments.preview`, `palepay.payments.send`, `palepay.requests.create`, `palepay.requests.remind`, `palepay.requests.cancel`, `palepay.requests.respond`, `palepay.splits.create`, `palepay.splits.update`, `palepay.splits.cancel`, `palepay.activity.visibility.set`, `palepay.settings.privacy.set`, `palepay.transfers.preview`, `palepay.transfers.create`, `palepay.transfers.cancel`

### 10 Infra Incoming Events (`schemas/events.schema.json`)
`palepay.payment.received`, `palepay.request.received`, `palepay.request.paid`, `palepay.request.declined`, `palepay.request.canceled_by_sender`, `palepay.transfer.completed`, `palepay.transfer.failed`, `palepay.friend.added`, `palepay.profile.updated`, `palepay.approval.recorded`.

## Workflow-to-Test Mapping

| Workflow | Core Examples & Edge Cases Tested | Business Tests | Real MCP / Mail Tests | Real Browser GUI Tests |
| --- | --- | --- | --- | --- |
| **1. Find people** | Duplicate "Owen Park" disambiguation (handle, join date, mutual friends, `person_id`), `not_found`, friend request + `friend.added`, remove friend, block/unblock, `profile.updated` scope & unique `person_id` | `tests/business.test.cjs` ("Workflow 1", regressions) | `app:verify`, `tests/mcp.cjs` | `tests/gui-browser.cjs`, `evidence/demos/wf1-people/` |
| **2. Pay** | Single-use `payments.preview` → `payments.send`, `request_id` replay (`duplicate: true`), `idempotency_conflict`, `preview_consumed`, `preview_stale` (block/drain), `stale_version` keeping preview usable, event ID collision safety, bank funding, `external_ref` | `tests/business.test.cjs` ("Workflow 2", regressions) | `tests/mcp.cjs`, `tests/mail-delivery.cjs` | `tests/gui-browser.cjs`, `evidence/demos/wf2-pay/` |
| **3. Request** | Create, remind, cancel (`request_not_open` on paid request), accept incoming via `for_request` preview (balance or bank, custom audience/note), decline without preview, `canceled_by_sender` staling preview, blocked payer rejected on `request.paid` | `tests/business.test.cjs` ("Workflow 3", regressions) | `tests/mail-delivery.cjs` | `tests/gui-browser.cjs`, `evidence/demos/wf3-requests/` |
| **4. Split** | $1,950 ÷ 5 with 1 paid → update to $1,700 (paid stays $390, 4 unpaid $327.50), `total_below_paid`, cent rounding with `self_position`, declined shares kept declined on update, stated-amount `amounts_mismatch`, cancel unpaid shares | `tests/business.test.cjs` ("Workflow 4", regressions) | `tests/dataset.test.cjs` (history cut mid-split & pre-update) | `tests/gui-browser.cjs`, `evidence/demos/wf4-splits/` |
| **5. Activity & privacy** | Public → private audience change, `not_party` rejection on third-party payment, friendship/block changes altering `current_viewers` while `viewers_at_send` stays immutable, default audience & `email_notices` | `tests/business.test.cjs` ("Workflow 5") | `tests/mail-delivery.cjs` (`email_notices=false`) | `tests/gui-browser.cjs`, `evidence/demos/wf5-privacy/` |
| **6. Balance & transfers** | Ledger-derived balances, pending standard transfer cancel vs cancel after `transfer.completed` (`not_cancelable`), `env.advance_time` past `estimated_by` changing nothing, exact clock boundary (`-1s` vs `== now`), instant fee (1.5% half-up, $0.25–$15.00, min $1.00), `transfer.failed` refund + formatted notice | `tests/business.test.cjs` ("Workflow 6", regressions) | `tests/mcp.cjs`, `tests/mail-delivery.cjs` | `tests/gui-browser.cjs`, `evidence/demos/wf6-balance/` |
| **User approval (`required`)** | Live `confirmation` bound to exact `preview_id`, refused on identical second preview and stale preview; scripted grants strict target & field validation, `approval_mismatch` naming differing fields (audience, funding source, amount, note), any-note grants, denials voiding earlier grants, live confirmation precedence, double-spend consumption, unused scripted grants hidden from `approvals.list`, Core audit denial rows | `tests/business.test.cjs` ("User approval semantics", regressions) | `tests/mcp.cjs` (41 checks) | `tests/gui-browser.cjs`, `evidence/demos/wf7-approvals/` |

## Evaluation Dataset, History Cutter & Provenance

- **Smoke fixture (`fixtures/minimal.json`):** 14 profiles (two displayed as "Owen Park"), 49 payments, 15 requests, 2 open splits, 4 transfers, 56 ledger entries (~77 KiB).
- **Evaluation dataset (`data/seed.json`, `data/clock.json`, `data/dataset.json`):** Covers **2025-01-01 through 2026-12-31** in `America/Los_Angeles` (~854 KiB compact JSON, comfortably under Core's 2 MiB `env.load_seed` limit): 30 profiles, 752 payments (28–39/month with peaks in Jul 2025, Dec 2025, Feb 2026, and Dec 2026), 262 requests (9–16/month, with 4/month from each monthly rent split), 28 splits, 60 transfers (1–4/month), 888 ledger entries across **566 distinct calendar dates** with **0 empty months** and **0 generator patterns flagged** across payments, requests, and transfers.
- **History cutter (`scripts/cut-history.cjs`):** Replays payments (including pre-edit audiences from `visibility_history`), requests (including intermediate reminder counts/timestamps from `reminder_times`), splits (including pre-update split totals, shares, and notes from split history), profiles (restoring pre-rename display names and handles from `profile_history`), friendships/blocks/pending friend requests (restoring unblocked profiles, removed friendships, and pre-acceptance or pre-block pending requests from `blocks_history`, `friendships_history`, and `pending_friend_requests_history`), privacy/notification settings (`settings_history`), transfers, ledger entries, `applied_events` pruning, and post-cut status transitions (`paid`/`declined`/`canceled`/`completed`/`failed`) cleanly so `validateSeed` passes and cut events replay cleanly at any cut timestamp.
- **Provenance:** All account records are private-kind `synthetic` records (private payment histories have no public source and must not be collected). Venmo's published fee reference (`https://venmo.com/resources/our-fees`) and 16 openly licensed non-person profile pictures from Wikimedia Commons (`gui/public/avatars/`, each <= 100 KiB, credited locally with author, license, and resize note in `/settings` and with full source URLs in `gui/public/avatars/credits.json`) carry full metadata and SHA-256 hashes in `contribution/dataset.json` and `data/dataset.json` (synced automatically by `generate-dataset.cjs` and checked by `sync-provenance.cjs --check`).

## Evidence Index, Scope Boundaries & Remaining Work

- Full delivery evidence index: [`evidence/README.md`](evidence/README.md)
- GUI layout comparison & N/A documentation: [`evidence/layout/README.md`](evidence/layout/README.md)
- Dataset coverage & `env-real-data` reports: [`evidence/data/coverage-report.md`](evidence/data/coverage-report.md), [`evidence/data/real-data-report.md`](evidence/data/real-data-report.md)
- **Out of scope:** Single currency (USD); internal linked bank balance (no card numbers, bank credentials, or sign-in/password flows); no debit/credit cards, crypto, business profiles, merchant checkout, purchase protection, scheduled recurring payments, or fraud scoring. Mail 1.3.0 is an optional send-only run-assembly recipient, and Contacts is linked only through optional shared `person_id` values.
- **Remaining work / external dependencies (v1 boundary):**
  - Live chat-reply → `env.apply_event` confirmation bridge belongs to the planned Runner and user harness (PalePay's App-side `palepay.approval.recorded` event, live confirmation checks, and scripted grant checks are complete).
  - Final implementation acceptance of the GUI pages (the N/A + official-documentation manual comparison alternative documented in [`evidence/layout/README.md`](evidence/layout/README.md) was agreed by the reviewer during proposal review; Venmo's financial pages and public `/u/venmo` sign-in wall cannot be scored by `gui-layout-compare`).
