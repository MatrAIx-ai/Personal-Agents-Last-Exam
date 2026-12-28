# Layout evidence (gui-layout-compare)

**Status: incomplete. No reference page was measured and no score is claimed.**

The plan asks for four scored pairs (home and search, NYP to WAS results,
passengers and payment, the reservation lookup form on My Trips) measured with
`skills/env/skills/gui-layout-compare/` against the live reference site. That
needs the reference pages open in a browser, and robots.txt and the terms of
use read first. On 2026-12-28 at 19:22 UTC plain requests, with no bypass of
any block, to https://www.amtrak.com/robots.txt,
https://www.amtrak.com/terms-and-conditions.html,
https://www.amtrak.com/terms-of-use and https://www.amtrak.com/ all returned
HTTP 403 with the site error page ("We are unable to complete your request at
this time"). Because robots.txt and the terms could not be read and the pages
could not be opened, no reference capture was made, no `reference.json`
exists, `layout_compare.py` was not run, and there is no
`layout-compare.txt` or `report/`. A layout run with missing reference pages
is incomplete by the skill's rule; the reference site was not requested
again after that check.

## What is here

| File | Content |
| --- | --- |
| `candidate.json` | `layout_facts.py` output (facts version 9) for four App pages, 1440 x 900 |
| `shots-app/` | The picture of each measured App page |
| `original-home-1.png`, `original-results-1.png` | The two verified screenshots of the reference home/search and results pages from before this build (510 x 660 pictures named in the plan). A picture cannot be measured by `layout_facts.py`, which reads a live page, so they are kept for manual review only. |

The leftover v1 originals (`original-home-2`, `original-home-3`,
`original-results-2`) and the v1 screenshots of the old React client
(`implemented-home`, `implemented-results-nyp-was-2026-12-23`) are removed.

Measured on 2026-12-28 on the shared Web Host (`runtime/web/server.cjs`),
Python Playwright 1.63.0 driving Google Chrome for Testing 158.0.8127.88
(`--browser chrome`, headless), viewport 1440 x 900, settle 1200 ms (default).
Seed: the default commuter seed (Jordan Avery), virtual time 2026-12-01 09:00
America/New_York.

```sh
node runtime/web/server.cjs --app ironvale --registry apps/ironvale/registry.json \
  --run layout-capture --state-dir <tmp> --port 8793
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/ironvale/evidence/layout/candidate.json \
  --width 1440 --height 900 --browser chrome --shots apps/ironvale/evidence/layout/shots-app \
  --first "http://127.0.0.1:8793/#access=<printed token>" \
  home="http://127.0.0.1:8793/#/" \
  results="http://127.0.0.1:8793/#/results?from=NYP&to=WAS&date=2026-12-18&adults=1&children=0" \
  checkout="http://127.0.0.1:8793/#/checkout?train=2026-12-18.2103.370&fare=business&adults=1&children=0" \
  trips="http://127.0.0.1:8793/#/trips"
```

## Pairs

| Pair | App page | Reference page | Status |
| --- | --- | --- | --- |
| home | `#/` | the reference home page with the trip search | App measured; reference blocked (HTTP 403, 2026-12-28); no score |
| results | `#/results` NYP to WAS, Dec 18, 2026 | the reference NYP to WAS results page | App measured; reference blocked (HTTP 403, 2026-12-28); no score |
| checkout | `#/checkout` Business on train 2103 | the reference passengers and payment page, stopping before any purchase | App measured; reference blocked (HTTP 403, 2026-12-28); no score |
| trips | `#/trips` (lookup form) | the reference reservation lookup form, empty | App measured; reference blocked (HTTP 403, 2026-12-28); no score |
| confirmation, cancel, change, account | `#/confirmation`, `#/trips/cancel`, `#/trips/change`, `#/account` | need a real reservation or loyalty account | N/A; offered for manual review |

## To finish the run

Only on a machine that can read the reference site's robots.txt and terms of
use, and only if they allow it: capture the four reference pages in the same
state and viewport (no purchase, no lookup submitted), then

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/ironvale/evidence/layout/reference.json \
  --width 1440 --height 900 --browser chrome --shots apps/ironvale/evidence/layout/shots-ref \
  home=<home URL> results=<NYP to WAS results URL> checkout=<passengers and payment URL> trips=<lookup form URL>
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/ironvale/evidence/layout/reference.json \
  apps/ironvale/evidence/layout/candidate.json --title "Ironvale Rail and the reference pages" \
  > apps/ironvale/evidence/layout/layout-compare.txt
```
