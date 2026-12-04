# BenchGuide GUI Layout Comparison Evidence (`gui-layout-compare`)

- **Desktop Result (`1280×900`):** **average `0.80` over 3 pages** (`catalog 0.84`, `compare 0.80`, `review 0.75`; pass mark `0.50`, ceiling `0.97`) → **`pass`**
  - Interactive HTML report: [report/index.html](report/index.html) · Summary: [layout-compare.txt](layout-compare.txt) · Side-by-side composite: [side-by-side-desktop-compare.jpg](side-by-side-desktop-compare.jpg)
- **Mobile Result (`390×844`):** **average `0.71` over 3 pages** (`catalog 0.83`, `review 0.86`, `compare 0.45`; pass mark `0.50`, ceiling `0.97`) → **`pass`**
  - Interactive HTML report: [report-mobile/index.html](report-mobile/index.html) · Summary: [layout-compare-mobile.txt](layout-compare-mobile.txt) · Side-by-side composite: [side-by-side-mobile-compare.jpg](side-by-side-mobile-compare.jpg)
- **Host & runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`)
- **Browser:** Google Chrome (Playwright `--browser chrome`), settle time `2500 ms` (reference) / `2000 ms` (candidate)
- **Synthetic run / account:** `gui-layout-benchguide` / `benchguide-maya` (`person-maya`, `sandbox` profile)
- **Reference capture dates:** `2026-12-02` (desktop) & `2026-12-03` (mobile), public unauthenticated RTINGS.com Air Purifier pages; zero personal data.

## Measured Page Pairs (Matched Category: Air Purifiers — Identical Pair Across Desktop & Mobile)

| Pair | Desktop (`1280×900`) | Mobile (`390×844`) | Reference URL (RTINGS.com) | Candidate Route (BenchGuide) |
| --- | ---: | ---: | --- | --- |
| `catalog` | **0.84** | **0.83** | `https://www.rtings.com/air-purifier/tools/table` | `/?category=air_purifier` |
| `review` | **0.75** | **0.86** | `https://www.rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh-mighty` | `/reviews/purifier-levoit-core-300` |
| `compare` | **0.80** | **0.45** | `https://www.rtings.com/air-purifier/tools/compare/winix-c610-vs-winix-c710/119394/150004` | `/compare/purifier-levoit-core-300-vs-purifier-xiaomi-2s` |

## Reproduction Commands (Exact Matching RTINGS.com Product Pair)

```sh
# Desktop (1280x900) — RTINGS.com reference
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/reference.json \
  --width 1280 --height 900 --browser chrome --settle-ms 2500 \
  --shots apps/benchguide/evidence/layout/shots-rtings \
  catalog="https://www.rtings.com/air-purifier/tools/table" \
  review="https://www.rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh-mighty" \
  compare="https://www.rtings.com/air-purifier/tools/compare/winix-c610-vs-winix-c710/119394/150004"

# Desktop (1280x900) — BenchGuide candidate on runtime/web/server.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/candidate.json \
  --width 1280 --height 900 --browser chrome --settle-ms 2000 \
  --first "$BENCHGUIDE_ACCESS_URL" \
  --shots apps/benchguide/evidence/layout/shots-app \
  catalog="$BENCHGUIDE_URL/?category=air_purifier" \
  review="$BENCHGUIDE_URL/reviews/purifier-levoit-core-300" \
  compare="$BENCHGUIDE_URL/compare/purifier-levoit-core-300-vs-purifier-xiaomi-2s"

python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/benchguide/evidence/layout/reference.json \
  apps/benchguide/evidence/layout/candidate.json \
  --title "BenchGuide vs RTINGS.com (Air Purifiers · Desktop 1280x900)" \
  --report apps/benchguide/evidence/layout/report \
  > apps/benchguide/evidence/layout/layout-compare.txt

# Mobile (390x844) — RTINGS.com reference (same product pair)
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/reference-mobile.json \
  --width 390 --height 844 --browser chrome --settle-ms 2500 \
  --shots apps/benchguide/evidence/layout/shots-rtings-mobile \
  catalog="https://www.rtings.com/air-purifier/tools/table" \
  review="https://www.rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh-mighty" \
  compare="https://www.rtings.com/air-purifier/tools/compare/winix-c610-vs-winix-c710/119394/150004"

# Mobile (390x844) — BenchGuide candidate on runtime/web/server.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/candidate-mobile.json \
  --width 390 --height 844 --browser chrome --settle-ms 2000 \
  --first "$BENCHGUIDE_ACCESS_URL" \
  --shots apps/benchguide/evidence/layout/shots-app-mobile \
  catalog="$BENCHGUIDE_URL/?category=air_purifier" \
  review="$BENCHGUIDE_URL/reviews/purifier-levoit-core-300" \
  compare="$BENCHGUIDE_URL/compare/purifier-levoit-core-300-vs-purifier-xiaomi-2s"

python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/benchguide/evidence/layout/reference-mobile.json \
  apps/benchguide/evidence/layout/candidate-mobile.json \
  --title "BenchGuide vs RTINGS.com (Air Purifiers · Mobile 390x844)" \
  --report apps/benchguide/evidence/layout/report-mobile \
  > apps/benchguide/evidence/layout/layout-compare-mobile.txt
```
