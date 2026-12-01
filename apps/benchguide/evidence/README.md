# BenchGuide GUI & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1)  
> **Synthetic run / account:** `gui-verify-benchguide` / `benchguide-maya` (`person-maya`)  
> **Browser & viewports:** Chromium `156.0.8078.4` · Desktop `1280×900` and Mobile `390×844`  
> **Reference product:** **RTINGS.com** (public, no-login lab-testing tables, review pages, and comparison tools; captured `2026-11-30T03:21Z`, zero personal data)  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget.

---

## 1. Side-by-Side Reference vs. Implemented GUI Comparison

| Workflow / State | Reference Product (RTINGS.com · `1280×900` · `2026-11-30`) | BenchGuide Implemented GUI (`1280×900` / `390×844`) | Functional Parity & Intentional Differences |
| --- | --- | --- | --- |
| **1. Catalog & Weighted Recommendation Table** | ![RTINGS Vacuum Table Tool](gui/ref-rtings-table.png)<br>Source: [rtings.com/vacuum/tools/table](https://www.rtings.com/vacuum/tools/table) | ![BenchGuide Catalog & Detail](gui/01-catalog-and-detail.png) | **Parity:** Category sidebar, search, filter/sort controls, weighted score ranking, and shortlist/dismissal badges.<br>**Intentional differences:** Synthetic 22-product catalog with a fixed 4-axis household weight profile (`noise`, `performance`, `reliability`, `value`); no affiliate links or checkout. |
| **2. Product Lab Test Details & Inline Charts** | ![RTINGS Cordless Vacuum Review](gui/ref-rtings-review.png)<br>Source: [rtings.com/vacuum/reviews/best/cordless](https://www.rtings.com/vacuum/reviews/best/cordless) | ![BenchGuide Re-ranked Bedroom Pick](gui/03-weights-reranked-bedroom.png) | **Parity:** Editorial pick badge (`Top Pick` / `Recommended` / `Budget Pick` / `Downgraded`), structured lab metrics, inline Matplotlib PNG lab measurement chart (with full-size modal preview and PNG download via authorized `blob:` URL), and chronological revision history (`Rev 1` → `Rev 2`). |
| **3. Side-by-Side Product Comparison Matrix** | ![RTINGS Headphones Compare Tool](gui/ref-rtings-compare.png)<br>Source: [rtings.com/headphones/tools/compare](https://www.rtings.com/headphones/tools/compare) | ![BenchGuide Compare Matrix](gui/04-compare-matrix.png) | **Parity:** Checkbox selection of 2–4 products and live side-by-side comparison (`benchguide.compare.matrix`) highlighting the computed **Weighted Profile Winner** under the user's active priority weights.<br>**Intentional differences:** Displays run-scoped household weighted scores directly rather than external retail price feeds. |

---

## 2. Ordered Core Workflow Sequences (Entry → Action → Error / Confirmation → Persisted Result)

1. **Initial load & inline lab chart rendering** ([01-catalog-and-detail.png](gui/01-catalog-and-detail.png)):
   - Host opens fixed Agent MCP session (`tools/list` discovers only business tools; zero `env.*` tools).
   - 22 lab-tested products load (`benchguide.catalog.search`), active product detail loads (`benchguide.review.get`), and the attached PNG chart renders inline via authorized `benchguide.asset.read` (`blob:` URL) with working **Enlarge chart** modal and **Download PNG**.
2. **Invalid input handling — zero-sum priority weights** ([02-weights-invalid-error.png](gui/02-weights-invalid-error.png)):
   - Click **Priority weights** → enter `0, 0, 0, 0` → click **Save profile** → backend rejects atomically with `invalid_arguments`, displaying `[role=alert][data-code=invalid_arguments]` without mutating weights.
3. **Weighted re-ranking & hard acoustic filter** ([03-weights-reranked-bedroom.png](gui/03-weights-reranked-bedroom.png)):
   - Update weights to quiet-bedroom profile (`0.60 / 0.20 / 0.10 / 0.10`), switch to **Air purifiers**, apply `Max High-mode noise: 58 dB` via **Filters & Sort** → `PureLeaf S1` (`52 dB`, `9.26/10`) ranks `#1` above louder `ClearAir X9 Pro` (`71 dB`).
4. **Side-by-side comparison matrix** ([04-compare-matrix.png](gui/04-compare-matrix.png)):
   - Check 2 products → click **Compare selected (2)** → calls `benchguide.compare.matrix` and highlights `PureLeaf S1` as **Weighted Profile Winner**.
5. **Shortlist write, XSS escaping, stale-version conflict, reload persistence & independent scenario event** ([05-revision-event-refreshed.png](gui/05-revision-event-refreshed.png)):
   - Save `HushFlow P4` to shortlist with untrusted HTML `<img src=x onerror="window.xssFired=true">` → rendered as plain text (`window.xssFired` remains falsy) and verified via Infra `env.snapshot`.
   - Open **Edit shortlist note**, apply a concurrent MCP `benchguide.shortlist.save`, submit stale form → visible `[role=alert][data-code=stale_version]` conflict preserving concurrent MCP note; verified after `page.reload()`.
   - Apply external Infra `env.apply_event` (`examples/scenario.json`: `benchguide.review.revise` downgrading `vac-aeroglide-s4`) → click **Refresh** → select `AeroGlide S4` → UI shows `Downgraded` badge and preserved `Rev 1` + `Rev 2` (`28% battery-controller failure rate`).
6. **Security boundary & responsive mobile layout** ([06-mobile-390x844.png](gui/06-mobile-390x844.png)):
   - Direct `POST /api/call` for `env.snapshot` from authenticated business session returns HTTP `403`.
   - Launching Host with `--profile scenario` hides all unauthorized write buttons (`Priority weights`, `Save to shortlist`, `Dismiss product`).
   - Narrow viewport `390×844` renders cleanly with `documentElement.scrollWidth <= window.innerWidth` (zero horizontal overflow) and zero uncaught JS/CSP errors.

---

## 3. Reproduce Locally

```bash
# 1. Start the interactive Web GUI on PALE's public Business Web Host (from repo root)
node runtime/web/server.cjs --app benchguide --registry /path/to/local-registry.json --run web-demo --profile sandbox

# 2. Run standalone business tests, Web Host boundary/controller tests, and full runtime verification
cd apps/benchguide
npm test
npm run example
PALE_RUNTIME_ROOT=../../runtime npm run test:gui

# 3. Full PALE public runtime verification (from repo root)
npm run app:verify -- --app apps/benchguide --output .artifacts/benchguide.json
```

---

## 4. Delivery Evidence Index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Catalog search, weighted scoring & comparison GUI | Agreed GUI addition (`#233#issuecomment-7264278390`), `benchguide@1.0.0`, `runtime@1.6.0` | [ref-rtings-table.png](gui/ref-rtings-table.png), [ref-rtings-compare.png](gui/ref-rtings-compare.png) | [01](gui/01-catalog-and-detail.png) → [02](gui/02-weights-invalid-error.png) → [03](gui/03-weights-reranked-bedroom.png) → [04](gui/04-compare-matrix.png) | `npm test` (11/11), `npm run test:gui`, `app:verify` (40/40), Chromium Playwright (19/19) | Standalone app; `env.snapshot` confirmed MCP parity & reload persistence | `datasets/eval-2025-2026.json` (24/24 mo, 49 dates) | Passed locally; awaiting official CI run on PR |
| Lab test details, inline PNG charts & revision history | Agreed GUI addition, `runtime/registrations/benchguide.json` | [ref-rtings-review.png](gui/ref-rtings-review.png) | [01](gui/01-catalog-and-detail.png) → [05](gui/05-revision-event-refreshed.png) → [06](gui/06-mobile-390x844.png) | `tests/business.test.cjs` tests 2, 4, 5, 9, 10; Playwright chart & event refresh checks | Verified PNG `blob:` rendering, `stale_version` conflict, `403` admin denial, `390×844` zero overflow | `fixtures/visual-cues.eval.json` (20 charts + A/B blind swap) | Passed locally; awaiting maintainer review |
