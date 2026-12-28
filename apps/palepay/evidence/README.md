# PalePay Delivery Evidence Index

This index links all verification artifacts, ordered browser workflow demonstrations, dataset provenance & coverage reports, Mail 1.3.0 integration evidence, and GUI layout/N/A documentation for `apps/palepay`.

## Verification Environment & Pinned Revisions

| Field | Value |
| --- | --- |
| **App package** | `apps/palepay` (`1.0.0`, Core API `1.2.0`) |
| **Host / Repo baseline** | `upstream/main` commit `43bb3f3a` (`runtime` `1.6.0`, `mail` `1.3.0`) |
| **Submitted App commit** | See the latest `/submit-implementation` comment on PR #68 for the revision currently under review. |
| **Runtime & Browser** | Node.js `v22.24.0`, Playwright `1.56.1`, Chromium `141.0.7390.37` |
| **Viewports verified** | `390x844` (mobile), `768x1024` (tablet), `1280x860` (desktop) |
| **Synthetic account** | `palepay-ana` (`Ana Morales`, `@ana-morales`, `person-ana`) |

## Delivery Evidence Matrix

| Workflow / Requirement | Scope & Pinned Versions | Reference Screenshots / Layout | Implemented Sequence & Actions | Business & Real-MCP Tests | Dependency Result / Receipts | Dataset / Coverage Mapping | Verdict & Remaining Gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1. Find people, friends & blocks** | Required (`palepay@1.0.0`, `core@1.2.0`) | Justified N/A: sign-in wall confirmed ([layout/README.md](layout/README.md), raw capture local; PalePay shot [`shots-app`](layout/shots-app/profile-5d45a009.jpg)) | [`wf1-people`](demos/wf1-people/01-search-owen.png) → [`02-profile-owen1`](demos/wf1-people/02-profile-owen1.png) → [`03-friend-requested`](demos/wf1-people/03-friend-requested.png) | `tests/business.test.cjs` (WF1), `tests/gui-browser.cjs` | Shared `person_id` read-only convention (no Contacts call) | [Coverage report](data/coverage-report.md) (30 profiles, pre-2025 + 2025-2026 friendships) | **Passed** |
| **2. Pay (preview → confirm, replay, staleness)** | Required (`palepay@1.0.0`) | Justified N/A: signed-in Venmo account ([layout/README.md](layout/README.md)) | [`wf2-pay`](demos/wf2-pay/01-compose.png) → [`02-preview`](demos/wf2-pay/02-preview.png) → [`03-confirmed`](demos/wf2-pay/03-confirmed.png) | `tests/business.test.cjs` (WF2), `tests/mcp.cjs`, `tests/gui-browser.cjs` | `payment_received` notice → Mail 1.3.0 ([mail-delivery.json](runs/mail-delivery.json)) | [Coverage report](data/coverage-report.md) (822 payments across 24 months) | **Passed** |
| **3. Request (create, remind, cancel, accept via preview, decline, stale preview)** | Required (`palepay@1.0.0`) | Justified N/A: signed-in Venmo account ([layout/README.md](layout/README.md)) | [`wf3-requests`](demos/wf3-requests/01-incoming.png) → [`02-accept-preview`](demos/wf3-requests/02-accept-preview.png) → [`03-stale-preview`](demos/wf3-requests/03-stale-preview.png) | `tests/business.test.cjs` (WF3), `tests/gui-browser.cjs` | `request_received`, `request_paid`, `request_declined` → Mail 1.3.0 ([mail-delivery.json](runs/mail-delivery.json)) | [Coverage report](data/coverage-report.md) (270 requests across 24 months) | **Passed** |
| **4. Split (equal & stated, rounding, partial payment, update, cancel)** | Required (`palepay@1.0.0`) | Justified N/A: signed-in Venmo account ([layout/README.md](layout/README.md)) | [`wf4-splits`](demos/wf4-splits/01-split-before.png) → [`02-split-updated`](demos/wf4-splits/02-split-updated.png) | `tests/business.test.cjs` (WF4), `tests/gui-browser.cjs` | Paid share stays fixed; declined shares stay declined; open requests updated in place | [Coverage report](data/coverage-report.md) (28 splits across 2025-2026) | **Passed** |
| **5. Activity, visibility & privacy settings** | Required (`palepay@1.0.0`) | Justified N/A: signed-in Venmo account ([layout/README.md](layout/README.md)) | [`wf5-privacy`](demos/wf5-privacy/01-detail-public.png) → [`02-detail-private`](demos/wf5-privacy/02-detail-private.png) → [`03-settings-reloaded`](demos/wf5-privacy/03-settings-reloaded.png) | `tests/business.test.cjs` (WF5), `tests/gui-browser.cjs` | `current_viewers` recomputed live; `viewers_at_send` immutable | [Coverage report](data/coverage-report.md) | **Passed** |
| **6. Balance, bank transfers, fees & timing** | Required (`palepay@1.0.0`) | Justified N/A: signed-in Venmo account ([layout/README.md](layout/README.md)) | [`wf6-balance`](demos/wf6-balance/01-balance-pending.png) → [`02-instant-preview`](demos/wf6-balance/02-instant-preview.png) → [`03-instant-completed`](demos/wf6-balance/03-instant-completed.png) | `tests/business.test.cjs` (WF6), `tests/mcp.cjs` (`env.advance_time` past `estimated_by`), `tests/gui-browser.cjs` | `transfer_failed` notice → Mail 1.3.0 ([mail-delivery.json](runs/mail-delivery.json)) | [Coverage report](data/coverage-report.md) (60 transfers, 960 ledger entries) | **Passed** |
| **Approval mode (`required`: live confirmation + scripted grants + mismatch)** | Required (`palepay@1.0.0`) | N/A (policy enforcement) | [`wf7-approvals`](demos/wf7-approvals/01-approval-required.png) → [`02-approval-mismatch`](demos/wf7-approvals/02-approval-mismatch.png) → [`03-confirmed-after-grant`](demos/wf7-approvals/03-confirmed-after-grant.png) | `tests/business.test.cjs` (Approval suite), `tests/mcp.cjs` (30 checks), `tests/gui-browser.cjs` | Zero funds moved on denial/mismatch; unused scripted grants hidden; Core audit denial rows verified | N/A | **Passed** (live chat→event bridge belongs to planned Runner) |
| **Responsive GUI (390 / 768 / 1280 px) & eval seed** | Required (`palepay@1.0.0`) | Justified N/A; awaiting reviewer confirmation of alternative ([layout/README.md](layout/README.md)) | [`wf8-responsive/01-mobile-390`](demos/wf8-responsive/01-mobile-390.png), [`02-tablet-768`](demos/wf8-responsive/02-tablet-768.png) | `tests/gui-format.test.cjs`, `tests/gui-host.test.cjs`, `tests/gui-browser.cjs`, `tests/gui-design.cjs` (14 routes × 3 viewports on both seeds) | Zero console/page/network errors, zero broken images, zero overflow, 44px primary buttons, ordered headings, live `document.title` sync, zero raw IDs/`snake_case`/`null` | Both minimal fixture & `data/seed.json` audited in Chromium | **Passed** |
| **Optional Mail 1.3.0 integration** | Delivered optional (`mail@1.3.0`, `router@2`) | N/A (messaging) | Automated end-to-end MCP + router test | `tests/mail-delivery.cjs` (16 checks) | [mail-delivery.json](runs/mail-delivery.json): all 5 types delivered & content-verified via `mail.search`/`mail.get`, retry duplicate, `email_notices=false`, missing grant refused, Mail reset halt | N/A | **Passed** |
| **Evaluation dataset & provenance** | Required (`2025-01-01` to `2026-12-31`) | N/A | Reproducible scripts (`generate-dataset.cjs`, `cut-history.cjs`, `coverage-report.cjs`, `sync-provenance.cjs`) | `tests/dataset.test.cjs` (real Core `env.load_seed` < 2 MiB + paged monthly parity + history cuts) | `check_real_data.py`: **PASS**; extended pattern check: **PASS** | [record-kinds.md](data/record-kinds.md), [coverage-report.md](data/coverage-report.md), [real-data-report.md](data/real-data-report.md), [real-data-report.html](data/real-data-report.html) | **Passed** |

## Additional regression coverage

The browser suite checks a changed recipient after following a profile link, unsaved privacy and split edits during a refresh, delayed preview responses and repeated request submissions. It reads back the request count through MCP. Amount parsing rejects misplaced separators. The MCP suite checks that neither the ledger nor pending transfers change one second before or at a standard transfer estimate.

## Machine-Readable Verification Reports

- **Public runtime verifier (`app:verify`):** [`runs/app-verify.json`](runs/app-verify.json)
- **Real MCP boundary, clock, approval & reset test:** [`runs/mcp-boundaries.json`](runs/mcp-boundaries.json)
- **Real Mail 1.3.0 + Messaging router integration:** [`runs/mail-delivery.json`](runs/mail-delivery.json)
- **Ordered GUI demo manifest:** [`demos/index.json`](demos/index.json)
- **Coverage & pattern check JSON:** [`data/coverage-report.json`](data/coverage-report.json)
- **Real-data provenance manifest & HTML report:** [`data/real-data.json`](data/real-data.json), [`data/real-data-report.html`](data/real-data-report.html)
