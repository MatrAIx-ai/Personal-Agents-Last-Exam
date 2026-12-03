# BenchGuide GUI Layout Comparison Evidence (`gui-layout-compare`)

- **Result:** **average `0.82` over 3 pages** (pass mark `0.50`, ceiling `0.97`) → **`pass`**
- **Interactive HTML report:** [report/index.html](report/index.html) (open locally from checkout)
- **Score summary:** [layout-compare.txt](layout-compare.txt)
- **Host & runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`)
- **Browser & viewport:** Google Chrome (Playwright `--browser chrome`), `1280×900`, settle time `2500 ms` (reference) / `1500 ms` (candidate)
- **Synthetic run / account:** `gui-layout-benchguide` / `benchguide-maya` (`person-maya`, `sandbox` profile)
- **Reference capture date:** `2026-12-02` (public, unauthenticated RTINGS.com Air Purifier pages; zero personal data)

## Measured Page Pairs (Matched Category: Air Purifiers)

| Pair | Score | Reference URL (RTINGS.com) | Candidate Route (BenchGuide) |
| --- | --- | --- | --- |
| `catalog` | **0.81** | `https://www.rtings.com/air-purifier/tools/table` | `/?category=air_purifier` |
| `review` | **0.81** | `https://www.rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh-mighty` | `/reviews/purifier-pureleaf-s1` |
| `compare` | **0.83** | `https://www.rtings.com/air-purifier/tools/compare/winix-c610-vs-winix-c710/119394/150004` | `/compare/purifier-pureleaf-s1-vs-purifier-clearair-x9` |

## Commands Used

```sh
# Step 2a — Measure live RTINGS.com Air Purifier reference pages
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/reference.json \
  --width 1280 --height 900 --browser chrome --settle-ms 2500 \
  --shots apps/benchguide/evidence/layout/shots-rtings \
  catalog="https://www.rtings.com/air-purifier/tools/table" \
  review="https://www.rtings.com/air-purifier/reviews/coway/airmega-ap-1512hh" \
  compare="https://www.rtings.com/air-purifier/tools/compare/coway-airmega-ap-1512hh-vs-levoit-core-300/18135/18141"

# Step 2b — Measure BenchGuide routes on runtime/web/server.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/benchguide/evidence/layout/candidate.json \
  --width 1280 --height 900 --browser chrome --settle-ms 1500 \
  --first "$BENCHGUIDE_ACCESS_URL" \
  --shots apps/benchguide/evidence/layout/shots-app \
  catalog="$BENCHGUIDE_URL/?category=air_purifier" \
  review="$BENCHGUIDE_URL/reviews/purifier-pureleaf-s1" \
  compare="$BENCHGUIDE_URL/compare/purifier-pureleaf-s1-vs-purifier-clearair-x9"

# Step 3 — Compute scores and build report/index.html
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/benchguide/evidence/layout/reference.json \
  apps/benchguide/evidence/layout/candidate.json \
  --title "BenchGuide vs RTINGS.com (Air Purifiers · 1280x900)" \
  --report apps/benchguide/evidence/layout/report \
  > apps/benchguide/evidence/layout/layout-compare.txt
```
