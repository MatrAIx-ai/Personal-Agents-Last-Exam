# BenchGuide GUI Layout Comparison Evidence (`gui-layout-compare`)

- **Desktop Result (`1280×900`):** **average `0.81` over 3 pages** (`catalog 0.85`, `compare 0.85`, `review 0.73`; pass mark `0.50`, ceiling `0.97`) → **`pass`**
  - Interactive HTML report: [report/index.html](report/index.html) · Summary: [layout-compare.txt](layout-compare.txt) · Side-by-side composite: [side-by-side-desktop-compare.jpg](side-by-side-desktop-compare.jpg)
- **Mobile Result (`390×844`):** **average `0.76` over 3 pages** (`catalog 0.87`, `review 0.88`, `compare 0.51`; pass mark `0.50`, ceiling `0.97`) → **`pass`**
  - Interactive HTML report: [report-mobile/index.html](report-mobile/index.html) · Summary: [layout-compare-mobile.txt](layout-compare-mobile.txt) · Side-by-side composite: [side-by-side-mobile-compare.jpg](side-by-side-mobile-compare.jpg)
- **Host & runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`)
- **Browser:** Google Chrome (Playwright `--browser chrome`), settle time `2500 ms` (reference) / `2000 ms` (candidate)
- **Synthetic run / account:** `gui-layout-benchguide` / `benchguide-maya` (`person-maya`, `sandbox` profile)
- **Reference capture dates:** `2026-12-02` (desktop) & `2026-12-03` (mobile), public unauthenticated RTINGS.com Air Purifier pages; zero personal data.

## Measured Page Pairs (Matched Category: Air Purifiers — Desktop & Mobile)

| Pair | Desktop (`1280×900`) | Mobile (`390×844`) | Reference URL (RTINGS.com) | Candidate Route (BenchGuide) |
| --- | ---: | ---: | --- | --- |
| `catalog` | **0.85** | **0.87** | `https://www.rtings.com/air-purifier/tools/table` | `/?category=air_purifier` |
| `review` | **0.73** | **0.88** | `https://www.rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh-mighty` | `/reviews/purifier-levoit-core-300` |
| `compare` | **0.85** | **0.51** | `https://www.rtings.com/air-purifier/tools/compare/winix-c610-vs-winix-c710/119394/150004` | `/compare/purifier-levoit-core-300s-ho-vs-purifier-levoit-core-300` |

## Notes on Reference Overlays & Unavailable Assets / Measurements

1. **RTINGS mobile Compare reference overlay (`390×844`):** As visible in [side-by-side-mobile-compare.jpg](side-by-side-mobile-compare.jpg), the unauthenticated RTINGS.com mobile capture includes an intrusive `"Quick question: What's the main reason you're not an RTINGS.com member?"` survey card and `"You have 3/3 free reviews left"` banner over the compare body. Those overlay elements cause `layout_facts.py` to detect `cards across: 1, card width: 358, card height: 129` on `reference-mobile.json`, which lowers the mobile `compare` structural score to `0.51` despite strong agreement on all non-overlay facts (`top bar height 79%`, `content starts at 99%`, `content width 94%`, `picture share 78%`). We retain the original unedited RTINGS reference capture and note the overlay transparently rather than treating the overlay blocks as equivalent product cards.
2. **Product photos vs. placeholders & charts:** BenchGuide renders only source-linked, permissively licensed product photographs (CC0 / CC BY / CC BY-SA; 18 models across all 4 categories, including 10 Wikimedia Commons photos indexed in `fixtures/photos-manifest.json`). Models without a licensed photo on file (such as `Levoit Core 300S` in the `Levoit Core 300S vs Levoit Core 300` reference pair) render a consistent `No product photo / No licensed photo on file` placeholder in both catalog and comparison views — acoustic charts are never substituted for product photos.
3. **Like-for-like acoustic measurements vs. weighted recommendations:** Both `Levoit Core 300S` (`54.5 dBA` high / `38.9 dBA` sleep, HouseFresh 1 m SPL) and `Levoit Core 300` (`50.2 dBA` high / `37.1 dBA` sleep, HouseFresh 1 m SPL) carry independent 1 m SPL readings, so their comparison displays the `Like-for-like 1 m SPL measurements` badge. When any compared model lacks a standardized 1 m High-mode SPL reading (e.g., `Winix 5500-2` or `Dyson Purifier Hot+Cool Purifying Heating Fan HP4B`), BenchGuide explicitly labels the verdict `Weighted recommendation · Partial measurement coverage` and marks the High-mode noise leader cell `Not comparable (missing reading)`.

## Before / After Visual Verification Captures

- **Before (`6b5c8e1`):**
  - `../screenshots/before/desktop-compare-core300s-vs-core300.png`
  - `../screenshots/before/mobile-compare-core300s-vs-core300.png`
- **After (current revision):**
  - `../screenshots/after/desktop-catalog-air-purifiers.png`
  - `../screenshots/after/desktop-catalog-with-photos.png` (Catalog thumbnails with real photo + consistent placeholder)
  - `../screenshots/after/desktop-compare-core300s-vs-core300.png` (Exact RTINGS reference pair `Levoit Core 300S` vs `Levoit Core 300`)
  - `../screenshots/after/desktop-compare-swapped-refreshed.png` (Swapped slot 0 to `Winix 5500-2` + full page refresh persistence check)
  - `../screenshots/after/desktop-compare-no-photo.png` (No-photo pair with long model name + partial measurement coverage)
  - `../screenshots/after/mobile-compare-core300s-vs-core300.png` (`390×844` viewport — zero overflow, unclipped header/categories, 0px card drift)

## Reproduction Commands

```sh
# Desktop (1280x900) — BenchGuide candidate on runtime/web/server.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/candidate.json \
  --width 1280 --height 900 --browser chrome --settle-ms 2000 \
  --first "$BENCHGUIDE_ACCESS_URL" \
  --shots apps/benchguide/evidence/layout/shots-app \
  catalog="$BENCHGUIDE_URL/?category=air_purifier" \
  review="$BENCHGUIDE_URL/reviews/purifier-levoit-core-300" \
  compare="$BENCHGUIDE_URL/compare/purifier-levoit-core-300s-ho-vs-purifier-levoit-core-300"

python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/benchguide/evidence/layout/reference.json \
  apps/benchguide/evidence/layout/candidate.json \
  --title "BenchGuide vs RTINGS.com (Air Purifiers · Desktop 1280x900)" \
  --report apps/benchguide/evidence/layout/report \
  > apps/benchguide/evidence/layout/layout-compare.txt

# Mobile (390x844) — BenchGuide candidate on runtime/web/server.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/candidate-mobile.json \
  --width 390 --height 844 --browser chrome --settle-ms 2000 \
  --first "$BENCHGUIDE_ACCESS_URL" \
  --shots apps/benchguide/evidence/layout/shots-app-mobile \
  catalog="$BENCHGUIDE_URL/?category=air_purifier" \
  review="$BENCHGUIDE_URL/reviews/purifier-levoit-core-300" \
  compare="$BENCHGUIDE_URL/compare/purifier-levoit-core-300s-ho-vs-purifier-levoit-core-300"

python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/benchguide/evidence/layout/reference-mobile.json \
  apps/benchguide/evidence/layout/candidate-mobile.json \
  --title "BenchGuide vs RTINGS.com (Air Purifiers · Mobile 390x844)" \
  --report apps/benchguide/evidence/layout/report-mobile \
  > apps/benchguide/evidence/layout/layout-compare-mobile.txt
```
