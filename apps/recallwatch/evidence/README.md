# RecallWatch Delivery Evidence Index

This index documents the real Chromium GUI workflow sequence run on the full-window seed `fixtures/full-window.json`, the matched U.S. CPSC public list and detail layout comparison, the `env-real-data` manifest and automated checker report, real U.S. CPSC photo sourcing, official-vs-scenario field separation, interactive watchlist and claim checks, and 2025 to 2026 coverage per [`docs/submission-evidence.md`](../../../docs/submission-evidence.md).

## 1. Environment and Capture Metadata

- **Browser:** `Chrome/159.0.8154.6` via Chrome DevTools Protocol
- **Viewport:** `1280x900` desktop and `390x844` mobile, `deviceScaleFactor: 1`
- **Web Host:** `runtime/web/server.cjs` with default seed `fixtures/full-window.json` declared in `app.json`
- **Synthetic run / account:** `rw-browser-evidence` / `acct-priya`
- **Reproducible browser command:**
  ```bash
  CHROMIUM_BIN=/path/to/chrome node --experimental-websocket apps/recallwatch/examples/browser-evidence.cjs
  ```
- **Observed browser checks:** `0` uncaught page errors, `327` visible pre-clock real CPSC product photos loaded above and below the fold with `0` broken images, future post-clock recalls hidden at scenario start `2026-11-18T12:00:00+00:00`, keyword search narrowing cleanly to `CPSC-27082`, focused Recall Detail view with official `cpsc.gov` source URL and separated Scenario Policy box, honest `No Official Photo` fallback on `RW-2026-021`, Watchlist removal persisted across `Page.reload()` in both GUI and MCP `env.snapshot`, Claim submission and receipt persisted across reload and updated by Infra `claim.decision`, and direct browser `POST /api/call` to `env.reset` rejected with HTTP `403`.
- **Interactive trace:** [`browser-trace.json`](browser-trace.json)

## 2. Matched CPSC List and Detail Evidence

Measured via `pale-env:gui-layout-compare` at `1336x950`, `facts_version: 9`, against live U.S. CPSC public pages: **[layout 0.68 -> pass](layout/report/index.html)** (full comparison in [`layout/README.md`](layout/README.md) and [`layout/layout-compare.txt`](layout/layout-compare.txt)).

| Reference / Surface | Source URL | Layout Score | Evidence Screenshot | What Is Verified |
| :--- | :--- | ---: | :--- | :--- |
| Live U.S. CPSC Recalls Reference | `https://www.cpsc.gov/Recalls` | Baseline | [`01-ref-cpsc-recalls.png`](screenshots/01-ref-cpsc-recalls.png) | Public CPSC landing and search baseline |
| **Search -> Sourced List Cards** | Local Web Host (`recalls-search`) | **0.67** | [`02-recalls-view.png`](screenshots/02-recalls-view.png) | Full-window seed (`347` visible recalls at scenario start) showing real official U.S. CPSC product photos on representative list cards, `Official CPSC` tag, bold `HAZARD:` box, and zero inferred proof badges mixed into official list cards |
| **Sourced CPSC Item Detail -> Photo and Source Link** | Local Web Host (`recall-detail`, `CPSC-27082`) | **0.69** | [`02c-cpsc-detail-photo-credit.png`](screenshots/02c-cpsc-detail-photo-credit.png) | Two-column detail page matching `cpsc.gov` recall detail structure with real official CPSC photo, public-domain credit, clickable `https://www.cpsc.gov/...` source URL, and `Official CPSC Notice Facts` clearly separated from `RecallWatch Portal Filing Assumptions` |
| **Honest No-Photo Item Detail** | Local Web Host (`RW-2026-021`) | N/A | [`02d-honest-no-photo-item.png`](screenshots/02d-honest-no-photo-item.png) | Clean neutral `No Official Photo` fallback when no agency product photo is attached, with `0` fake SVG illustrations and `0` broken image tags |
| **Empty Search State** | Local Web Host (`recalls-search`) | N/A | [`02b-recalls-empty-state.png`](screenshots/02b-recalls-empty-state.png) | Clean empty-state panel when search returns no matches |

![CPSC Recalls reference](screenshots/01-ref-cpsc-recalls.png)
![Full-window Search list with real CPSC photos](screenshots/02-recalls-view.png)
![Sourced CPSC item detail with real photo and source credit](screenshots/02c-cpsc-detail-photo-credit.png)
![Honest no-photo item detail fallback](screenshots/02d-honest-no-photo-item.png)

## 3. Separate Household, Watchlist, Claim, and Mobile Functional Checks

Authenticated household and claim-workflow surfaces have no public unauthenticated CPSC counterpart and are verified separately via live Chromium walkthrough and MCP `env.snapshot` readback in [`browser-trace.json`](browser-trace.json):

1. **Household Inventory and Lot Exposure (`03-inventory-view.png`):** `recallwatch.inventory.list` with household member names and lot-level match status.
2. **Alert Watchlists Action and Reload (`04-watchlists-view.png`):** Removing `wl-toys-digest` drops active count `6 -> 5` and persists across full `Page.reload()` in both GUI and MCP `env.snapshot` (`status: "deleted"`).
3. **Claim Start Form (`05a-claims-start-form.png`):** Global recall search hidden on Claims tab, with structured product, remedy, and proof controls.
4. **Proof-Required Rejection (`05-claims-proof-rejected.png`):** Submitting without a proof reference renders an inline error next to `#claim-proof-id` with `0` persisted writes.
5. **Claim Cancel (`05b-claims-cancelled.png`):** Cancelling returns cleanly to the Claims list with `0` persisted writes.
6. **Claim Submission and Confirmation Receipt (`06-claims-proof-submitted.png`):** Submitting with `rcpt-oat-daycare-2026` persists `clm-33` and renders `rcpt-clm-33`.
7. **Reload Persistence and Independent Infra `claim.decision` (`07-claims-after-reload-and-mcp.png`):** Full `Page.reload()` preserves `clm-33` and `rcpt-clm-33`, and independent Infra `claim.decision` (`approved_refund`) updates the GUI cleanly.
8. **Mobile Responsive Walkthrough (`08-mobile-recalls.png` to `11-mobile-claim-receipt.png`):** Verified at `390x844` with `<= 2px` horizontal overflow and non-wrapping `Search` button.

## 4. Real-Data Provenance, Manifest, and Coverage Verification

- **Automated `env-real-data` Checker (`PASS`, 0 evidence errors, 0 leak-scan hits):**
  - Manifest: [`data/real-data.json`](data/real-data.json)
  - Per-record labels: [`data/labels.json`](data/labels.json)
  - Record-kinds table: [`data/record-kinds.md`](data/record-kinds.md)
  - Exact-head checker reports: [`data/real-data-report.md`](data/real-data-report.md) and [`data/real-data-report.html`](data/real-data-report.html)
  - Drawn side-by-side CPSC examples: [`data/examples/CPSC-25473.png`](data/examples/CPSC-25473.png), [`data/examples/CPSC-25472.png`](data/examples/CPSC-25472.png), [`data/examples/CPSC-25433.png`](data/examples/CPSC-25433.png)
- **Official CPSC Facts vs. Simulated Portal Fields:** Official CPSC fields (`announcement_id`, `published_at`, `brand`, `product_name`, `hazard`, `summary`, `upc`, `source_url`, `source_credit`, and official product photo) come verbatim from the U.S. CPSC Recalls REST API (`https://www.saferproducts.gov/RestWebServices/Recall`, public domain under 17 U.S.C. 105). Portal workflow fields (`proof_required`, `remedy_deadline_at`, `remedy_types`, `severity`, `category`) are explicitly labeled as simulated RecallWatch scenario assumptions in the GUI, in `contribution/dataset*.json`, and as `mixed` in `evidence/data/labels.json`.
- **Full-Window Coverage (`coverage-report.json`):** `fixtures/full-window.json` holds `491` total records across all `24` months `2025-01` through `2026-12` (`0` missing months, `121` distinct dates): `357` real U.S. CPSC recall notices (`94.7%` of all `377` recalls, `23/24` months at `93%` to `100%` real, all `357/357` paired with their real official CPSC product photos), `20` synthetic household scenario recalls, `76` synthetic inventory items, `6` synthetic watchlists, and `32` synthetic claims.
- **Asset Bundle Accounting (`contribution/assets.catalog.json`):** Within `runtime/profiles/local-reference.json`'s `64`-asset and `1,048,576`-byte limits, `assets/cpsc/` bundles `56` standalone real CPSC product photos alongside `6` synthetic label cards, `1` declared missing optional asset, and `1` UI icon (`64` assets total). All `357` real CPSC product photos render offline in the GUI via `gui/src/app.js`. Synthetic label illustrations and the UI icon are never counted as real product photos.
- **Temporal Cutoff:** At scenario start `2026-11-18T12:00:00+00:00`, `347` recalls are visible and `30` post-clock recalls (including `CPSC-27104` and all `2026-12` notices) remain hidden until virtual time advances.
