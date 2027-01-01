# BayRide Layout Comparison Evidence

This directory stores the automated structural layout comparison between BayRide on the shared PALE Web Host and live public pages on mbta.com, produced with `skills/env/skills/gui-layout-compare/scripts/layout_compare.py` using `facts_version: 9` at viewport `1336x950`.

## Files

- `reference.json`: Live browser measurements captured on 2026-12-29 from five public mbta.com pages: `https://www.mbta.com/`, `https://www.mbta.com/schedules`, `https://www.mbta.com/alerts/subway`, `https://www.mbta.com/fares`, and `https://www.mbta.com/customer-support`.
- `candidate.json`: Matching browser measurements of BayRide served through `runtime/web/server.cjs` across the five corresponding views: `home`, `schedules`, `alerts`, `fares`, and `claims`.
- `layout-compare.txt`: Full command output from `layout_compare.py`.
- `report/index.html`: Self-contained side-by-side visual comparison report with synchronized scrolling and structural metrics.
- `shots/`: Source JPEGs referenced by `reference.json` and `candidate.json`.

## Justified N/A views

Account-private transit workflows such as CharlieCard value top-up, monthly pass scheduling, mobile ticket activation, and personal commute subscriptions sit behind authenticated account portals on external sites and are not publicly accessible without sign-in. Those views are documented and verified end to end through the interactive Chromium walkthrough in `../browser-trace.json` and `../screenshots/`.

## Reproduction

```bash
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/bayride/evidence/layout/reference.json \
  apps/bayride/evidence/layout/candidate.json \
  --title "BayRide and mbta.com"
```
