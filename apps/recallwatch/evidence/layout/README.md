# RecallWatch GUI Layout Comparison Evidence

## 1. Layout Comparison Summary

Measured via the official `pale-env:gui-layout-compare` workflow at `1336x950` viewport, `1200 ms` settle time, `facts_version: 9`, using Headless Chromium `Chrome/159.0.8154.6` against the shared PALE Web Host running synthetic run `rw-layout-compare` on account `acct-priya` with default seed `fixtures/full-window.json`.

| Page Name | Reference URL | Reference Capture Date | Candidate Surface | Score | Status | Notes |
| --- | --- | --- | --- | ---: | --- | --- |
| `recalls-search` | `https://www.cpsc.gov/Recalls` | `2026-12-29` | Hosted RecallWatch Recalls catalog | **0.67** | **pass** | Top bar 209 vs 211 px, content width 1144 vs 1163 px, 6-column category grid, card width 187 vs 204 px, card height 102 vs 103 px, picture share 6% vs 8%. Main difference is the live CPSC page's auxiliary row list below the category grid while RecallWatch uses a two-column recall card grid. |
| `recall-detail` | `https://www.cpsc.gov/Recalls/2027/Allstar-Recalls-Sharper-Image-Tabletop-and-Infinity-Fire-Pits-Due-to-Risk-of-Serious-Injury-from-Burn-and-Fire-Hazards` | `2026-12-29` | Hosted RecallWatch Recall Detail view for `CPSC-27082` | **0.69** | **pass** | Top bar 209 vs 211 px, 2 columns matching 2, widest column 645 vs 645 px, content width 1011 vs 1248 px. Main difference is compact two-column metadata rows on RecallWatch versus taller stacked sections on the live CPSC notice page. |
| `inventory` / `watchlists` / `claims` | N/A | N/A | Hosted RecallWatch authenticated tabs | N/A | Verified via E2E walkthrough | Authenticated household inventory, alert watchlists, and transactional remedy-claim flows have no public unauthenticated counterpart on `cpsc.gov`. Verified separately in [`../README.md`](../README.md) and [`../browser-trace.json`](../browser-trace.json). |

- Overall score: **average 0.68 over 2 pages, pass mark 0.50 -> pass**.
- Full text comparison: [`layout-compare.txt`](layout-compare.txt)
- Visual side-by-side HTML report: [`report/index.html`](report/index.html)
- Measured facts files: [`reference.json`](reference.json) and [`candidate.json`](candidate.json)

## 2. Reproducible Commands

Reference and candidate facts were measured with the exact `FACTS` script from `skills/env/skills/gui-layout-compare/scripts/layout_facts.py` at `1336x950`, and scored with:

```bash
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/recallwatch/evidence/layout/reference.json \
  apps/recallwatch/evidence/layout/candidate.json \
  --title "RecallWatch vs. U.S. CPSC Recalls (cpsc.gov)" \
  --report apps/recallwatch/evidence/layout/report \
  > apps/recallwatch/evidence/layout/layout-compare.txt
```
