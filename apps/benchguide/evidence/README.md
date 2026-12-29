# BenchGuide GUI & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`)  
> **Synthetic run / account:** `gui-verify-benchguide` / `benchguide-maya` (`person-maya`)  
> **Browser & viewports:** Google Chrome (Playwright) · Desktop `1280×900` and Mobile `390×844`  
> **Reference product:** **RTINGS.com** (matched **Air Purifier** public pages: `air-purifier/tools/table`, `coway/airmega-ap-1512hh-mighty`, and `winix-c610-vs-winix-c710/119394/150004`, zero personal data)  
> **Layout comparison reports (`#319`):**  
> - **Desktop (`1280×900`):** **[layout 0.81 -> pass](layout/report/index.html)** (`catalog 0.83`, `compare 0.85`, `review 0.73` — [layout-compare.txt](layout/layout-compare.txt))  
> - **Mobile (`390×844`):** **[layout 0.74 -> pass](layout/report-mobile/index.html)** (`catalog 0.82`, `compare 0.53`, `review 0.86` — [layout-compare-mobile.txt](layout/layout-compare-mobile.txt))  
> **Screenshots `gui/01`–`06`:** retaken with headless Chrome on the default data after the review-update, limits and button texts changed. The layout reports and the images in `layout/` and `screenshots/` were made before that change and were not run again.
>
> **Real-data evidence (`#531` / `#633`):** **[real-data-report.html](data/real-data-report.html)** (`PASS`, exit `0` — [real-data-report.md](data/real-data-report.md) · [record-kinds.md](data/record-kinds.md) · [real-data.json](data/real-data.json) · [labels.json](data/labels.json); `132/154 = 85.7%` real+mixed products, `22` CC-licensed Wikimedia Commons photos, `9` air purifiers with verified multi-speed HouseFresh 1 m SPL measurements)  
> **Full-dataset Runtime + MCP readback:** [eval-runtime-mcp.json](eval-runtime-mcp.json) (`154` eval products, `132` real + `22` synthetic, `38` MCP resources, exact SHA-256 readback verified)  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget.

---

## 1. Side-by-Side Reference vs. Implemented GUI (Desktop `1280×900` & Mobile `390×844`)

### Desktop Compare (`0.85`) & Desktop Review (`0.73`)

![Desktop Compare Side-by-Side](layout/side-by-side-desktop-compare.jpg)

![Desktop Review Side-by-Side](layout/side-by-side-desktop-review.jpg)

### Mobile Compare (`0.53`, `0px` overflow) & Mobile Review (`0.86`, `0px` overflow)

![Mobile Compare Side-by-Side](layout/side-by-side-mobile-compare.jpg)

![Mobile Review Side-by-Side](layout/side-by-side-mobile-review.jpg)

| Page / Route | Desktop (`#319`) | Mobile (`#319`) | Key Parity & Real-Data Details |
| --- | --- | --- | --- |
| **Results Table** (`/?category=air_purifier`) | **0.83** | **0.82** | 10-column structured results table (`10/10` cells agreement), category filter pills, weighted/composite/noise scores, natural product-guide copy (zero benchmark/evaluation copy). |
| **Product Review** (`/reviews/purifier-levoit-core-300`) | **0.73** | **0.86** | 2-column review layout (`2/2` columns), real Wikimedia Commons photo with small license link (`CC BY-SA 2.0`), **Product Specs** table separating `Published test` (HouseFresh 1 m SPL: `37.1 / 40.5 / 50.2 dBA`, linked) from `Manufacturer spec` (`24–50 dB`, `141 CFM / 240 m³/h`, `219 sq ft`), and **Noise Profile** chart. Empty photo-provenance panels are omitted on products without photos. |
| **Side-by-Side Compare** (`/compare/purifier-levoit-core-300-vs-purifier-xiaomi-2s`) | **0.85** | **0.53** | Parallel 2-product first screen with real photos, `★ Winner` badge, aligned Street Price (`$99` vs `$169`), Independent High-mode Noise (`50.2 dBA` [Published test · HouseFresh] vs **`Not available`**), Rated Noise Range (`24–50 dB` vs `31–66 dB(A)` [Manufacturer spec]), CADR (`141 CFM / 240 m³/h` vs `310 m³/h (~182 CFM)` [Manufacturer spec]), weighted comparison scores, and **Noise Profile** section below. |

---

## 2. Verification Summary

- `npm run app:verify -- --app apps/benchguide`: **40/40 checks passed**
- `node --test apps/benchguide/tests/business.test.cjs`: **13/13 passed** (including visual-blind A/B swap & 24-month eval dataset checks)
- `node --test apps/benchguide/tests/gui.test.cjs`: **3/3 passed** (CSRF, `403` admin denial, idempotency, `stale_version`, persistence, `scenario` read-only mode; unknown and malformed addresses; README launch command and App clock)
- `node apps/benchguide/scripts/gui-clickthrough.cjs`: results in [gui-clickthrough.json](gui-clickthrough.json) (headless Chrome on the evaluation data: not-found pages, unusable filter addresses, search, changes made over MCP, out-of-date dialogs, household limits, both event types as the pages show them, 390 px width)
- `node apps/benchguide/scripts/verify-eval-runtime-mcp.cjs`: **passed** (loads full `fixtures/eval-2025-2026.json` via `runtime/mcp-server.cjs`, verifies `purifier-levoit-core-300` `50.2 dBA` published measurement, `purifier-xiaomi-2s` `Not available`, and exact SHA-256 MCP `resources/read` bytes)
- Playwright E2E + UI Copy Audit (Desktop `1280×900` + Mobile `390×844` across Catalog, Levoit Review, Xiaomi Review, Synthetic Review, Compare, Shortlist): **0 console errors, 0 broken images, 0 horizontal overflow, 0 benchmark-facing words, 0 empty provenance panels**.
