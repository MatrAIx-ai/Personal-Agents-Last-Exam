# Personal Records (`apps/personal-records`) — Implementation Evidence Index

This document records reproducible verification evidence for the approved v1 plan of `@pale/app-personal-records` (`proposals/environment/personal-records.md`).

## 1. Environment & Scope

- **App ID / Version:** `personal-records` (`1.0.0`, `core_api_version: 1.2.0`)
- **Public PALE Runtime Matrix:** Node.js 18+ (`plugin.cjs`, `service.cjs`, `tools.json`, built-in Node modules only)
- **Standalone SQLite Engine:** Node.js 22.5+ (`src/index.cjs` using `node:sqlite`)
- **Deferred in v1:** Live cross-App reads (`Mail`, `Files`, `Calendar`, `Contacts` — simulated only in standalone tests), live Outbound Mail router delivery (`real_delivery: false`), and independent Web UI confirmation (`confirm_update` is blocked in `scenario` policy; independent user decisions use `env.apply_event` `personal-records.confirm_decision`).

## 2. Public Runtime & MCP Verification

### 2.1 App Verifier (`app:verify`)
```bash
node runtime/cli.cjs verify --app apps/personal-records
```
- **Observed result:** `"passed": true`
  - **46/46** runtime checks passed (manifest, schemas, seed, tool discovery, `env.*` agent isolation, MCP envelope, read immutability, `env.load_seed`, `env.apply_event`, idempotency, `env.reset`, persistence across MCP restarts).
  - **`business` stage:** passed (`5/5` tests in `tests/business.test.cjs`).
  - **`event-example` stage:** passed (`examples/run.cjs`: `documents_before: 3` -> `documents_after: 4`).

### 2.2 Public Agent/Infra MCP Confirmation & Staged Delivery (`tests/pale-runtime.test.cjs`)
```bash
cd apps/personal-records && node --test tests/pale-runtime.test.cjs
```
- **Observed result:** `2/2` passed:
  1. **Confirmation boundary (`document_metadata` & `claim`):**
     - Rejects empty and invalid-value `proposed_changes` (including strict RFC 3339 `valid_until` format checks) with `invalid_arguments`, leaving `env.snapshot` unchanged.
     - Blocks Agent `personal-records.confirm_update` in `scenario` policy (`permission_denied`).
     - Rejects unbound `confirm_decision` (`invalid_arguments`), mismatched `expected_proposal_hash` (`proposal_mismatch`), stale `expected_target_state_hash` (`stale_proposal_version`), and replayed `confirm_decision` (`duplicate: true` on same `event_id`, `invalid_state` on new `event_id` with pre/post snapshot equality).
     - Verifies authorized `env.apply_event` (`personal-records.confirm_decision`) for both `document_metadata` and `claim` targets with persisted `personal-records.get_document` readback.
  2. **Staged payslip delivery (`doc_emp_payslip_2026_11`):**
     - Verifies `personal-records.get_document` returns `not_found` before delivery, and returns `ok` after `env.apply_event` (`personal-records.inject_document`) with `created_at` / `ingested_at` equal to event time (`2026-11-28T09:00:00-08:00`) and preserved `represented_date` (`{ value: "2026-11-28", precision: "day", provenance: "extracted_from_text" }`).

### 2.3 Reference Clock Suite
```bash
node --test runtime/tests/clock.test.cjs
```
- **Observed result:** `7/7` passed (using package-local `apps/personal-records/registry.json` so `apps.registry.json` remains at the 7 baseline apps).

## 3. Dataset Load & Staged Replay (`#260` Evaluation History)

```bash
node apps/personal-records/scripts/export-pale-seed.cjs --verify-load
```
- **Observed result:**
  - `first_session_at`: `"2026-11-18T09:00:00-08:00"`
  - `pre_session_availability_at`: `"2026-11-18T08:59:00-08:00"` (strictly `< first_session_at`; equality excluded)
  - `pre_session_loaded_objects`: `158` (`in_window_2025_2026: 124` across all 24 months in `America/Los_Angeles`, `pre_window_before_2025: 16`, `unresolved_dates: 25`)
  - `staged_post_cutoff_events`: `7` (excluded from pre-session snapshot, verified absent before delivery, applied via `env.apply_event`, and queried via `personal-records.search` -> `post_staged_documents: 165`, `post_staged_payslip_total: 24`).

## 4. Browser / Web Host Workflow Verification

### 4.1 Web Host Boundary & Interactive Workflow
```bash
npm run web -- --app personal-records --registry apps/personal-records/registry.json
```
Automated verification of the Web Host endpoints and controller coverage:
```bash
cd apps/personal-records && node --test tests/gui-web-host.test.cjs
node --test runtime/web/host.test.cjs
```
- **Observed result:**
  - `tests/gui-web-host.test.cjs`: `2/2` passed (`scenario` policy blocks `confirm_update` with `403` and hides `env.*`; `sandbox` profile serves `gui/host.html` + `gui/src/app.js`, covers all 13 `tools.json` operations, verifies Flate-compressed digital PDF text extraction & body-only search hit, verifies unreadable PDFs report `EXTRACTION_FAILED`, and verifies 158-record pagination + full-collection `category_counts` reaching page 2 `"Payslip 2026-08 - Apex Tech"`).
  - `runtime/web/host.test.cjs`: `5/5` passed.
  - **Chromium Walkthrough (`evidence/walkthrough/`):** `01_list_158.png` → `02_page2_158.png` → `03_filtered_tax.png` → `04_document_preview.png` (`1440×900`, zero page errors).

### 4.2 Reference Product & Layout Comparison (`evidence/layout/`)
- **Reference product:** Paperless-ngx (`https://demo.paperless-ngx.com/`) — MHTML captures saved from a live authenticated demo session in [`evidence/reference/`](reference/).
- **UI surfaces:** `contribution/gui.json` (`pale.gui.v1` reviewer renderer) + `gui/host.html` / `gui/src/app.js` (Web Host interactive UI) + `gui/index.html` (standalone SQLite preview).
- **Layout comparison (`layout_compare.py`):** **average `0.61` (`pass`, threshold `0.50`)** at `1440×900` in Chromium (`documents_list: 0.70`, `filtered_tax: 0.71`, `document_detail: 0.44`). See [`evidence/layout/report/index.html`](layout/report/index.html), [`evidence/layout/layout-compare.txt`](layout/layout-compare.txt), and [`evidence/layout/README.md`](layout/README.md).
- **Paired side-by-side screenshots (`evidence/paired/`):** [`01_documents_list_pair.png`](paired/01_documents_list_pair.png), [`02_filtered_tax_pair.png`](paired/02_filtered_tax_pair.png), and [`03_document_detail_pair.png`](paired/03_document_detail_pair.png) (Paperless-ngx left, Personal Records right at `1440×900`).

## 5. Full Package Test Suite

```bash
cd apps/personal-records && node --test tests/*.test.cjs
```
- **Observed result:** `36/36` passed (0 failed, 0 skipped).
