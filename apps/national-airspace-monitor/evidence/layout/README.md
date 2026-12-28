# Layout evidence (gui-layout-compare)

**Status: incomplete.** The App side is measured; the reference side is not. This container's network does not
allow the two reference hosts: on 2026-12-28 one request to each, `https://nasstatus.faa.gov/` and
`https://www.fly.faa.gov/adv/advADB.jsp`, was refused by the environment's proxy (`connect_rejected`, HTTP 403,
host not allowed). No live page or MHTML of the reference could be captured here. A layout run with missing
reference pages is incomplete by the skill's rule, so no score or pass is claimed.

## What is here

| File | Content |
| --- | --- |
| `candidate.json` | `layout_facts.py` output (facts version 9) for the App pages below, 1440 x 900 |
| `shots-app/` | The picture of each measured App page |

Measured with the skill in `skills/env/skills/gui-layout-compare/` on 2026-12-28, from the PR checkout at commit
ceab189 plus the Stage 4 and 5 working tree, on the shared Web Host (`runtime/web/server.cjs`), Python Playwright
1.66.1 driving Google Chrome for Testing 158.0.8127.88 (`--browser chrome`, headless), viewport 1440 x 900, settle
1200 ms (default). Seed fixture: traveler Lena Ortiz (generated), virtual time 2026-12-06 12:25 America/New_York.

```sh
node runtime/web/server.cjs --app national-airspace-monitor --registry apps/national-airspace-monitor/registry.json \
  --run layout-capture --state-dir <tmp> --port 8792
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/national-airspace-monitor/evidence/layout/candidate.json \
  --width 1440 --height 900 --browser chrome --shots apps/national-airspace-monitor/evidence/layout/shots-app \
  --first "http://127.0.0.1:8792/#access=<printed token>" \
  status="http://127.0.0.1:8792/#/" airport="http://127.0.0.1:8792/#/airports/DEN" \
  advisories="http://127.0.0.1:8792/#/advisories" advisory-detail="http://127.0.0.1:8792/#/advisories/nam-adv-20261206-051" \
  planned="http://127.0.0.1:8792/#/planned"
```

## Pairs

| Pair | App page | Reference page | Status |
| --- | --- | --- | --- |
| status | `#/` | https://nasstatus.faa.gov/ (national map and list) | App measured; reference to capture |
| airport | `#/airports/DEN` | the DEN airport view on nasstatus.faa.gov | App measured; reference to capture |
| advisories | `#/advisories` | https://www.fly.faa.gov/adv/advADB.jsp (advisories of a day) | App measured; reference to capture |
| advisory-detail | `#/advisories/nam-adv-20261206-051` | ATCSCC advisory 051 of 2026-12-06 on fly.faa.gov | App measured; reference to capture |
| planned | `#/planned` | the operations plan advisory on fly.faa.gov | App measured; reference to capture |
| search, event detail | `#/search`, `#/events/...` | none with the same role | Not paired |
| account, follows, trips, alerts, preferences | `#/account...` | none | N/A: the reference site has no accounts (App-modeled pages) |

## To finish the run (needs a machine that can reach the two hosts)

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/national-airspace-monitor/evidence/layout/reference.json \
  --width 1440 --height 900 --browser chrome --shots apps/national-airspace-monitor/evidence/layout/shots-ref \
  status=https://nasstatus.faa.gov/ airport=<the DEN airport view URL> \
  advisories=https://www.fly.faa.gov/adv/advADB.jsp advisory-detail=<the detail URL of a ground stop advisory> \
  planned=<the detail URL of an operations plan advisory>
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/national-airspace-monitor/evidence/layout/reference.json \
  apps/national-airspace-monitor/evidence/layout/candidate.json --title "National Airspace Monitor and the FAA status pages" \
  > apps/national-airspace-monitor/evidence/layout/layout-compare.txt
```

The advisories database keeps only recent days, so the detail pages captured will be later advisories, not the App's
2026-12-06 records; pick ones of the same type and similar length. Keep MHTML captures outside
the repository and record where they are kept.
