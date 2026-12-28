# Layout evidence (gui-layout-compare)

**Status: incomplete. Only the App side is measured; no reference page was
measured and no score is claimed.**

The plan asks for five scored pairs (home and search, ATL to JFK results,
flight status, passenger and payment, and the trip lookup form on My Trips)
measured with `skills/env/skills/gui-layout-compare/` against the live
reference airline website (named in `contribution/dataset.json`). The build
environment used for this version cannot reach that website, and the review
asked for no further requests to it, so no reference page was opened: there
is no `reference.json`, `layout_compare.py` was not run, and there is no
`layout-compare.txt` and no `report/`. A layout run with missing reference
pages is incomplete by the skill's rule, and no score is given or estimated.

## What is here

| File | Content |
| --- | --- |
| `candidate.json` | `layout_facts.py` output (facts version 9) for the five App pages, 1440 x 900 |
| `shots-app/` | The picture of each measured App page |
| `original-home-1.png`, `original-results-1.png` | Screenshots of the reference home page with its search panel and of an ATL to JFK results page (Dec 9, 2026), captured from the live site on Dec 3, 2026 for the earlier version (510 x 660 pictures). Kept for manual review only: `layout_facts.py` reads a live page, not a picture. |

Removed in this version: the other earlier captures (`original-home-2` to
`original-home-6`, `original-results-2` to `original-results-5`) and the two
screenshots of the removed React client (`implemented-home`,
`implemented-results-atl-jfk-2026-12-09`). The owner-verified captures of
Dec 4, 2026 named in the plan are not in this repository.

Measured on 2026-12-28 on the shared Web Host (`runtime/web/server.cjs`), Python
Playwright 1.66.1 driving Google Chrome for Testing 158.0.8127.88
(`--browser chrome`, headless), viewport 1440 x 900, settle 1200 ms (default).
Seed: the default credit user (Sam Whitfield, `fixtures/seed-credit.json`),
virtual time 2026-12-01 09:00 America/New_York.

```sh
node runtime/web/server.cjs --app heronwing --registry apps/heronwing/registry.json \
  --run layout-capture --state-dir <tmp> --port 8794
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/heronwing/evidence/layout/candidate.json \
  --width 1440 --height 900 --browser chrome --shots apps/heronwing/evidence/layout/shots-app \
  --first "http://127.0.0.1:8794/#access=<printed token>" \
  home="http://127.0.0.1:8794/#/" \
  results="http://127.0.0.1:8794/#/results?trip=oneway&from=ATL&to=JFK&date=2026-12-16&adults=1&children=0" \
  status="http://127.0.0.1:8794/#/status?mode=number&flight=HWA+2420&date=2026-12-16" \
  book="http://127.0.0.1:8794/#/book?trip=oneway&from=ATL&to=JFK&date=2026-12-16&of=HWA+2420&oc=main&adults=1&children=0" \
  trips="http://127.0.0.1:8794/#/trips"
```

## Pairs

| Pair | App page | Reference page | Status |
| --- | --- | --- | --- |
| home | `#/` | the reference home page with the flight search panel | App measured; reference not opened; no score |
| results | `#/results` ATL to JFK, Dec 16, 2026 | the reference ATL to JFK one way results page | App measured; reference not opened; no score |
| status | `#/status` HWA 2420, Dec 16, 2026 | the reference public flight status page, ATL to JFK | App measured; reference not opened; no score |
| book | `#/book` Main Cabin on HWA 2420 | the reference passenger and payment page, reached through a real search and stopping before any purchase | App measured; reference not opened; no score |
| trips | `#/trips` (lookup form) | the reference trip lookup form, empty, no lookup submitted | App measured; reference not opened; no score |
| confirmation, change, cancel, account | `#/confirmation`, `#/trips/change`, `#/trips/cancel`, `#/account` | need a real purchase, a real reservation or a real loyalty account | N/A; their ordered sequences tied to MCP state are in `../browser/report.json` |

## To finish the run

Only on a machine that can open the reference site, after reading its
robots.txt and terms of use and only if they allow it: capture the five
reference pages in the same state and viewport (no purchase, no lookup
submitted), then

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/heronwing/evidence/layout/reference.json \
  --width 1440 --height 900 --browser chrome --shots apps/heronwing/evidence/layout/shots-ref \
  home=<home URL> results=<ATL to JFK results URL> status=<flight status URL> book=<passenger and payment URL> trips=<lookup form URL>
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/heronwing/evidence/layout/reference.json \
  apps/heronwing/evidence/layout/candidate.json --title "Heronwing Airways and the reference pages" \
  > apps/heronwing/evidence/layout/layout-compare.txt
```

The run passes when every captured pair is scored and the average reaches 0.5.
