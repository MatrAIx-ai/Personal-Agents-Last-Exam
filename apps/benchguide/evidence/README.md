# BenchGuide GUI & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`)  
> **Synthetic run / account:** `gui-verify-benchguide` / `benchguide-maya` (`person-maya`)  
> **Browser & viewports:** Google Chrome (Playwright `--browser chrome`) · Desktop `1280×900` and Mobile `390×844`  
> **Reference product:** **RTINGS.com** (matched **Air Purifier** public pages: table tool, product review, and side-by-side comparison; captured `2026-12-02`, zero personal data)  
> **Layout comparison report (`#319`):** **[layout 0.82 -> pass](layout/report/index.html)** ([layout-compare.txt](layout/layout-compare.txt) · [layout/README.md](layout/README.md))  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget.

---

## 1. Side-by-Side Reference vs. Implemented GUI Comparison (Matched Air Purifiers · `1280×900`)

| Workflow / State | Layout | Reference Product (RTINGS.com Air Purifiers · `2026-12-02`) | BenchGuide Implemented GUI (`1280×900`) | Functional Parity & Intentional Differences |
| --- | --- | --- | --- | --- |
| **1. Air Purifier Results Table (`/?category=air_purifier`)** | **0.81** | ![RTINGS Air Purifier Table](gui/ref-rtings-table.jpg)<br>Source: [rtings.com/air-purifier/tools/table](https://www.rtings.com/air-purifier/tools/table) | ![BenchGuide Air Purifier Table](gui/01-catalog-table.png) | **Parity:** Multi-tier crimson/white top bar (`191px` vs `240px`), preset filter pills, 10-column structured results table (`10/10` cells agreement) with green/amber score badges, High-mode dB, and compare checkboxes.<br>**Remaining delta:** `list row height` (`64px` vs `32px`, `50%`) because BenchGuide shows product category + key feature subtitle on a second line for scannability; no login paywall or affiliate links. |
| **2. Product Lab Review & Inline Chart (`/reviews/purifier-pureleaf-s1`)** | **0.81** | ![RTINGS Air Purifier Review](gui/ref-rtings-review.jpg)<br>Source: [rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh-mighty](https://www.rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh-mighty) | ![BenchGuide PureLeaf S1 Review](gui/03-review-detail-chart.png) | **Parity:** 2-column review layout (`2/2` columns, `100%`), sticky left review-sections/actions rail, inline Matplotlib PNG lab chart via authorized `blob:` URL (`picture share 5% vs 6%`, `94%`), RTINGS-style score stack, Our Verdict, Lab Measurements (`5/5` cells), and Revision Changelog.<br>**Remaining delta:** `list row height` (`63px` vs `275px`, `23%`) because BenchGuide renders compact lab-measurement rows rather than tall price-retailer cards. |
| **3. Parallel Side-by-Side Comparison First Screen (`/compare/purifier-pureleaf-s1-vs-purifier-clearair-x9`)** | **0.83** | ![RTINGS Air Purifier Compare](gui/ref-rtings-compare.jpg)<br>Source: [rtings.com/air-purifier/tools/compare/winix-c610-vs-winix-c710/119394/150004](https://www.rtings.com/air-purifier/tools/compare/winix-c610-vs-winix-c710/119394/150004) | ![BenchGuide Parallel Compare](gui/04-compare-parallel-first-screen.png) | **Parity:** First screen puts **both selected products, interactive dropdown selectors, and their verified lab chart images side by side** (`picture share 11% vs 9%`, `80%`; `list row width 998 vs 984`, `99%`), placing a `★ Winner` badge on the winning column without replacing either product, followed by Our Verdict and aligned key metrics table (`4` vs `6` cells). Supports live product swaps, 2–4 products, direct URLs, and reload persistence. |
| **4. Household Shortlist & Dismissed (`/shortlist`)** | N/A (requires RTINGS sign-in) | Private RTINGS tracked-products list requires user sign-in | Covered in interactive E2E (`XSS` escaping, `stale_version` conflict, MCP readback & reload persistence) | Dedicated `/shortlist` route backed by `benchguide.shortlist.{list,save,remove,dismiss}`. |

---

## 2. Ordered Core Workflow Sequences (Entry → Action → Error / Confirmation → Persisted Result & MCP Readback)

1. **Results Table, category routing & reload persistence** ([01-catalog-table.png](gui/01-catalog-table.png)):
   - Host opens fixed Agent MCP session (`tools/list` exposes only BenchGuide business tools; zero `env.*` tools).
   - Initial `/` renders all 22 lab-tested products; clicking **Air Purifiers** navigates to `/?category=air_purifier` (7 rows) and persists identically across `page.reload()`.
2. **Invalid input guard & household priority re-ranking with MCP readback** ([02-weights-invalid-error.png](gui/02-weights-invalid-error.png)):
   - Click **Priority weights** → enter `0, 0, 0, 0` → submit → backend rejects atomically with `[role=alert][data-code=invalid_arguments]`.
   - Submit quiet-bedroom weights (`0.60 / 0.20 / 0.10 / 0.10`) → header pill updates to `Noise 60%`, catalog re-ranks live, and independent Agent MCP `benchguide.profile.get_weights` + Infra `env.snapshot` confirm `noise_score === 0.6`.
3. **Product review route, inline `blob:` lab chart & browser Back/Forward** ([03-review-detail-chart.png](gui/03-review-detail-chart.png)):
   - Click **PureLeaf S1** → navigates to `/reviews/purifier-pureleaf-s1`, loads verified lab PNG chart via authorized `benchguide.asset.read` (`blob:` URL), opens **Enlarge chart** modal cleanly, and browser `goBack()` / `goForward()` restore exact routes and state.
4. **Parallel side-by-side comparison first screen, live dropdown swap & reload** ([04-compare-parallel-first-screen.png](gui/04-compare-parallel-first-screen.png)):
   - Direct visit to `/compare/purifier-pureleaf-s1-vs-purifier-clearair-x9` renders both product columns side by side at the top of the first view with parallel lab charts, `★ Winner` badge on `PureLeaf S1`, Our Verdict, and aligned key metrics table.
   - Switching Product 2 dropdown to `HushFlow P4` updates URL to `/compare/purifier-pureleaf-s1-vs-purifier-hushflow-p4`, calls `benchguide.compare.matrix`, and persists identically across `page.reload()`.
5. **Shortlist XSS escaping, `stale_version` conflict & external `review.revise` event** ([05-revision-event-refreshed.png](gui/05-revision-event-refreshed.png)):
   - Saving untrusted `<img src=x onerror="window.bgXss=true">` on `HushFlow P4` renders safely as plain text (`window.bgXss` falsy).
   - Concurrent MCP `benchguide.shortlist.save` while modal is open triggers visible `[role=alert][data-code=stale_version]`; `/shortlist` displays the persisted concurrent MCP note.
   - Applying external Infra `env.apply_event` (`examples/scenario.json`: `benchguide.review.revise` on `vac-aeroglide-s4`) and clicking **Refresh** on `/reviews/vac-aeroglide-s4` immediately surfaces `Downgraded` and preserved `Rev 1` + `Rev 2` (`28% battery-controller failure rate`).
6. **Zero console errors, security boundary & responsive mobile (`390×844`)** ([06-mobile-390x844.png](gui/06-mobile-390x844.png)):
   - Zero browser console errors and zero failed requests across all routes (including `/favicon.svg`).
   - Mobile `390×844` renders parallel compare stacked cleanly with `documentElement.scrollWidth <= window.innerWidth`.
   - Direct `POST /api/call` for `env.snapshot` returns HTTP `403`; `--profile scenario` hides all write buttons (`Priority weights`, `Save to shortlist`, `Dismiss product`).

---

## 3. Delivery Evidence Index

| Workflow / requirement | Scope and pinned versions | Reference screenshots & layout report | Implemented sequence / actions | Business, MCP & browser tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Air Purifier table, weighted re-ranking & parallel side-by-side comparison | Agreed GUI iteration (`#233#issuecomment-7336812756`, `#348`, `#319`), `benchguide@1.0.0`, `runtime@1.6.0` | [ref-rtings-table.jpg](gui/ref-rtings-table.jpg), [ref-rtings-compare.jpg](gui/ref-rtings-compare.jpg) · [layout 0.82 -> pass](layout/report/index.html) | [01](gui/01-catalog-table.png) → [02](gui/02-weights-invalid-error.png) → [04](gui/04-compare-parallel-first-screen.png) → [06](gui/06-mobile-390x844.png) | `npm test` (11/11), `npm run test:gui`, `app:verify` (40/40), Chrome E2E (13/13) | Standalone app; MCP `profile.get_weights` + `env.snapshot` readback & reload parity verified | `datasets/eval-2025-2026.json` (24/24 mo, 49 dates) | Passed locally; awaiting official CI & maintainer review |
| Product lab review, inline PNG charts, shortlist & revision history | Agreed GUI iteration, `runtime/registrations/benchguide.json` | [ref-rtings-review.jpg](gui/ref-rtings-review.jpg) · [layout 0.82 -> pass](layout/report/index.html) | [03](gui/03-review-detail-chart.png) → [05](gui/05-revision-event-refreshed.png) | `tests/business.test.cjs` tests 1–11; Chrome E2E Back/Forward, XSS, `stale_version`, `review.revise`, `403`, `scenario` | Zero console/network errors, `403` admin denial, `390×844` zero overflow | `fixtures/visual-cues.eval.json` (20 charts + A/B blind swap) | Passed locally; awaiting maintainer review |
