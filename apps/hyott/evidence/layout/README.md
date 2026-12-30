# Layout evidence (gui-layout-compare)

**Status: no reference, no score.** The App side is measured; the reference side is not. This container's network
does not allow www.hyatt.com (the proxy refuses the connection with HTTP 403), and the materials hold no live page
or MHTML of the original, so no reference page could be measured here. Every pair is therefore unscored; the run is
incomplete by the skill's rule and no score or pass is claimed.

## What is here

| File | Content |
| --- | --- |
| `candidate.json` | `layout_facts.py` output (facts version 9) for the App pages below, 1440 x 900 |
| `shots-app/` | The picture of each measured App page |

Measured with the skill in `skills/env/skills/gui-layout-compare/` on 2026-12-30, from the PR checkout at
620e7f1 plus the Stage D working tree (destination cards, photo cards, filters, map view), on the shared Web Host (`runtime/web/server.cjs`), Python
Playwright 1.56.0 driving Google Chrome for Testing 158.0.8127.88 (headless), viewport 1440 x 900, settle 1200 ms
(default). Synthetic run: seed u01 (generated member Marcus Bell, Silver), run clock 2027-01-07 09:00 America/Chicago.

```sh
node runtime/web/server.cjs --app hyott --registry apps/hyott/registry.json \
  --run layout-capture --state-dir <tmp> --port 8792
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/hyott/evidence/layout/candidate.json \
  --width 1440 --height 900 --shots apps/hyott/evidence/layout/shots-app \
  --first "http://127.0.0.1:8792/#access=<printed token>" \
  home="http://127.0.0.1:8792/#/" \
  results="http://127.0.0.1:8792/#/results?city=chicago&check_in=2027-01-13" \
  results-map="http://127.0.0.1:8792/#/results?city=chicago&check_in=2027-01-13&view=map" \
  property="http://127.0.0.1:8792/#/property/hyott-house-chicago-schaumburg?city=chicago&check_in=2027-01-13" \
  checkout="http://127.0.0.1:8792/#/checkout?property=hyott-house-chicago-schaumburg&check_in=2027-01-13&nights=1&payment=cash&option=cash%3A0%3A1&city=chicago" \
  manage="http://127.0.0.1:8792/#/manage" account="http://127.0.0.1:8792/#/account" program="http://127.0.0.1:8792/#/program"
```

## Pairs

| Pair | App page | Reference page | Status |
| --- | --- | --- | --- |
| home | `#/` | https://www.hyatt.com/ | App measured; no reference, no score |
| results | `#/results?city=chicago&check_in=2027-01-13` | the hyatt.com search results for Chicago, IL, the same night, 1 room, 2 adults | App measured; no reference, no score |
| results-map | `#/results?city=chicago&check_in=2027-01-13&view=map` | the same hyatt.com search in its map view | App measured; no reference, no score |
| property | `#/property/hyott-house-chicago-schaumburg?...` | the rates page of the mapped property (Hyatt House Chicago/Schaumburg) for the same night | App measured; no reference, no score |
| checkout | `#/checkout?...` | the hyatt.com review and book step for the same rate, captured before any payment entry | App measured; no reference, no score (needs a signed-in session; MHTML, personal data redacted) |
| manage | `#/manage` | the hyatt.com find a reservation page | App measured; no reference, no score |
| account | `#/account` | the author's World of Hyatt account overview, personal data redacted | App measured; no reference, no score |
| program | `#/program` | the World of Hyatt program overview and award chart pages | App measured; no reference, no score |
| confirmation, change with preview, cancel with preview | `#/confirmation/ID`, `#/manage/modify/ID`, `#/manage/cancel/ID` | N/A here | N/A: the original shows these only after a real booking; screenshots of the App side are in `../browser/` |

## To finish the run (needs a machine that can reach hyatt.com)

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/hyott/evidence/layout/reference.json \
  --width 1440 --height 900 --shots apps/hyott/evidence/layout/shots-ref \
  home=https://www.hyatt.com/ results=file:///path/to/results-chicago.mhtml results-map=file:///path/to/results-chicago-map.mhtml property=file:///path/to/rates-schaumburg.mhtml \
  checkout=file:///path/to/review-book.mhtml manage=file:///path/to/find-reservation.mhtml \
  account=file:///path/to/redacted-account.mhtml program=file:///path/to/program.mhtml
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/hyott/evidence/layout/reference.json \
  apps/hyott/evidence/layout/candidate.json --title "Hyott and hyatt.com" \
  > apps/hyott/evidence/layout/layout-compare.txt
```

That writes `report/index.html`. Keep MHTML captures outside the repository and record where they are kept.

## Expected differences

No hotel photo is bundled yet (see `../../README.md`, Web pages): hotel image slots read "No photo" and the home
cards show each city's map, so the picture share of the results and property pages will be lower than on the
original until the photos are built. The map view uses a fixed USGS basemap image per city with markers for the 23
hotels that have a recorded location, where the original has an interactive map with a marker for every hotel.
