# RecallWatch (`apps/recallwatch`) — Delivery Evidence Index

This index documents the real Chromium GUI workflow sequence spun on the **full-window seed** (`fixtures/full-window.json`), reference-product comparison, real U.S. CPSC photo sourcing, official-vs-scenario field separation, claim-flow functional checks, and 2025–2026 coverage per [`docs/submission-evidence.md`](../../../docs/submission-evidence.md).

## 1. Environment & Capture Metadata

- **Browser:** `HeadlessChrome/153.0.8010.12` (Google Chrome for Testing, real Chromium CDP)
- **Viewport:** `1280×900` desktop (`390×844` mobile), `deviceScaleFactor: 1`
- **Web Host:** `runtime/web/server.cjs` (PALE runtime `1.6.0`, Core API `1.2.0`), default seed `fixtures/full-window.json` (`app.json`)
- **Synthetic run / account:** `rw-browser-evidence` / `acct-priya` (`person-priya`)
- **Reproducible browser command (offline):**
  ```bash
  SKIP_REF=1 CHROMIUM_BIN=/path/to/chrome-headless-shell node apps/recallwatch/examples/browser-evidence.cjs
  ```
- **Observed browser checks:** `0` uncaught `pageerror`s, `>= 300` real CPSC product photos loaded above and below the fold (`0` broken images, `0` fake SVG illustrations), future post-clock recalls hidden at scenario start (`2026-11-18T12:00:00+00:00`), full `Page.reload()` persistence confirmed, independent Infra `claim.decision` reflected on reload, direct browser `POST /api/call` to `env.reset` denied with HTTP `403`.

## 2. Matched CPSC List & Detail Evidence (Separate from Claim-Flow Checks)

Measured via `pale-env:gui-layout-compare` (`1336×950`, Chromium `153.0.8010.12`, facts v9) against **U.S. CPSC Recalls** (`https://www.cpsc.gov/Recalls`): **[layout pass](layout/report/index.html)** (full facts in [`layout/README.md`](layout/README.md) and [`layout/layout-compare.txt`](layout/layout-compare.txt)).

| Reference / Surface | Source URL | Evidence Screenshot | What Is Verified |
| :--- | :--- | :--- | :--- |
| Live U.S. CPSC Recalls Reference | `https://www.cpsc.gov/Recalls` | [`01-ref-cpsc-recalls.png`](screenshots/01-ref-cpsc-recalls.png) | Public CPSC landing & search baseline |
| **Search → Sourced List Cards (`full-window.json`)** | Local Web Host (`#/recalls`) | [`02-recalls-view.png`](screenshots/02-recalls-view.png) | Full-window seed (`340` visible recalls at scenario start) showing real official U.S. CPSC product photos on representative list cards (`Official CPSC` tag, bold `HAZARD:` box, no inferred proof badges mixed into official list cards) |
| **Sourced CPSC Item Detail → Photo & Source Credit** | Local Web Host (`#/recalls`, `CPSC-27082`) | [`02c-cpsc-detail-photo-credit.png`](screenshots/02c-cpsc-detail-photo-credit.png) | Real official CPSC product photograph + explicit U.S. CPSC public-domain photo & recall-number credit (`17 U.S.C. § 105`), clickable `cpsc.gov` source URL, and **`Official CPSC Notice Facts`** clearly separated from **`RecallWatch Portal Filing Assumptions (Scenario Policy — Not Official CPSC Terms)`** |
| **Honest No-Photo Item Detail** | Local Web Host (`#/recalls`, `RW-2026-021`) | [`02d-honest-no-photo-item.png`](screenshots/02d-honest-no-photo-item.png) | Clean neutral **`No Official Photo`** fallback when no agency product photo is attached (`0` fake SVG illustrations, `0` placeholder cards counted as real photos), with scenario filing assumptions clearly separated |
| **Empty Search State** | Local Web Host (`#/recalls`) | [`02b-recalls-empty-state.png`](screenshots/02b-recalls-empty-state.png) | Clean empty-state panel (`No matching recalls found`) |

![CPSC Recalls reference](screenshots/01-ref-cpsc-recalls.png)
![Full-window Search list with real CPSC photos](screenshots/02-recalls-view.png)
![Sourced CPSC item detail with real photo and source credit](screenshots/02c-cpsc-detail-photo-credit.png)
![Honest no-photo item detail fallback](screenshots/02d-honest-no-photo-item.png)

## 3. Separate Claim-Flow, Household & Mobile Functional Checks

*These authenticated household and claim-workflow surfaces have no public unauthenticated CPSC counterpart and are verified separately from the matched CPSC list/detail evidence above:*

1. **Household Inventory & Lot Exposure (`03-inventory-view.png`):** `recallwatch.inventory.list` with human-readable household member names and lot-level match status.
2. **Alert Watchlists (`04-watchlists-view.png`):** `recallwatch.watchlist.list` with severity and delivery cadence labels.
3. **Claim Start Form (`05a-claims-start-form.png`):** Global recall search hidden on Claims tab; structured `Product & Lot → Remedy → Proof → Submit/Cancel` form.
4. **Proof-Required Rejection (`05-claims-proof-rejected.png`):** Submitting without a proof reference renders an inline error next to `#claim-proof-id` with `0` persisted writes.
5. **Claim Cancel (`05b-claims-cancelled.png`):** Cancelling returns cleanly to the Claims list with `0` persisted writes.
6. **Claim Submission & Confirmation Receipt (`06-claims-proof-submitted.png`):** Submitting with `rcpt-oat-daycare-2026` persists `clm-33` and renders `rcpt-clm-33`.
7. **Reload Persistence & Independent Infra `claim.decision` (`07-claims-after-reload-and-mcp.png`):** Full `Page.reload()` preserves `clm-33` / `rcpt-clm-33`, and independent Infra `claim.decision` (`approved_refund`) updates the GUI cleanly.
8. **Mobile Responsive Walkthrough (`08-mobile-recalls.png` – `11-mobile-claim-receipt.png`):** Verified at `390×844` with `<= 2px` horizontal overflow and non-wrapping `Search` button.

## 4. Proof-Reference Validation Boundary & Official vs. Scenario Separation

- **Official CPSC Notice Facts vs. Scenario Assumptions:** Official CPSC notice fields (`announcement_id`, `published_at`, `brand`, `product_name`, `hazard`, `summary`, `affected_lots`, `source_url`, `source_credit`, real product photo) come verbatim from the U.S. CPSC Recalls REST API (`https://www.saferproducts.gov/RestWebServices/Recall`). Portal claim-workflow fields (`proof_required`, `remedy_deadline_at`, `remedy_types`) are **RecallWatch scenario assumptions** and are explicitly labeled as non-official portal policy in the GUI (`.rw-scenario-assumptions`) and dataset manifests (`contribution/dataset*.json`).
- **Proof-Reference Validation Boundary (v1):** `src/common.cjs` validates presence and structured reference syntax (`{ kind: "file_ref" | "asset_ref" | "receipt_ref", id, version? }` with `version >= 1`). v1 does not verify document existence or purchase facts outside RecallWatch's standalone package boundary.

## 5. Real CPSC Sourcing, Photo Accounting & Full-Window Coverage

- **Real CPSC recalls & real photos (no illustrations counted as photos):**
  - `fixtures/full-window.json` (**481 records** across all 24 months `2025-01..2026-12`, verified via `node apps/recallwatch/examples/coverage-report.cjs` -> [`coverage-report.json`](coverage-report.json)):
    - **334 real U.S. CPSC recall notices** (`data_source: "cpsc_official_api"`), all **334 / 334** paired with their real official U.S. CPSC product photographs (public domain, `17 U.S.C. § 105`) visible on list cards and detail pages in the GUI.
    - **Asset bundle accounting (`contribution/assets.catalog.json`):** Because `runtime/profiles/local-reference.json` enforces `max_assets: 64` and `max_bundle_bytes: 1,048,576`, `assets/cpsc/` + `assets.catalog.json` bundle **56** unique real CPSC product photos (all `14` CPSC recalls in `minimal.json` plus the next `42` most recent visible CPSC recalls in `full-window.json`) alongside the `8` existing non-CPSC package assets (`6` synthetic label cards, `1` declared missing optional asset, `1` UI icon) = **64 assets / 333.6 KB**. The remaining `278` older CPSC notices also render their real official CPSC product photos in the offline GUI via `CPSC_PHOTOS_B64`.
    - **Synthetic illustrations are NEVER counted as real photos:** The `6` synthetic PNG label cards (`label-*.png`) and `1` UI icon (`ui/recallwatch-icon.png`) are explicitly classified as synthetic and are not rendered as real product photos; synthetic scenario notices without an agency photo render the neutral `No Official Photo` fallback.
    - **Synthetic household/scenario records (`147` records):** `33` synthetic scenario recalls, `76` household inventory items, `6` alert watchlists, and `32` remedy claims.
  - `fixtures/minimal.json`: compact `58`-record smoke fixture (`14` real CPSC recalls with `14/14` bundled CPSC photos + `20` synthetic recalls + household/claim records) used by unit tests (`tests/business.test.cjs`).
- **Temporal cutoff:** At scenario start `2026-11-18T12:00:00+00:00`, `recall.search` and `recall.get` enforce `published_at <= virtual_now` so post-clock notices (`CPSC-27104`, etc.) are hidden until time advances.
