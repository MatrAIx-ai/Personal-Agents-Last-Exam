# Layout evidence (gui-layout-compare)

**Status: incomplete. Only the App side is measured; no reference page was
measured and no score is claimed.**

The plan asks for five scored pairs (home and search, results, quote with
extras, checkout, and the reservation lookup form on the manage page)
measured with `skills/env/skills/gui-layout-compare/` against the live
reference car rental website (named in `contribution/dataset.json`). The
skill measures live pages or MHTML saved from a live session; it cannot
measure screenshots, so the two verified captures below cannot be scored
either. There is no `reference.json`, `layout_compare.py` was not run, and
there is no `layout-compare.txt` and no `report/`. A layout run with missing
reference pages is incomplete by the skill's rule, and no score is given or
estimated.

## robots.txt and terms check

| Date | Address | Outcome |
| --- | --- | --- |
| 2026-12-31 | `https://www.hertz.com/robots.txt` | Not read: the host name does not resolve from the build environment of this version (its network allowlist does not include the site). One request was made; it was not retried. |
| 2026-12-31 | the site's terms of use page | Not requested: it is on the same host, which does not resolve from this environment. |

So the robots.txt rules and the terms that would allow or forbid opening the
five reference pages are still not known. Before the pairs are measured, the
owner has to read both from a machine that reaches the site and record the
result here; the pairs below are only measured if both allow it.

## Pairs

| Pair | App page | Reference page and address | Date | Status |
| --- | --- | --- | --- | --- |
| home | `#/` | the reference home page with the car search panel, `https://www.hertz.com/` | 2026-12-31 | App measured; reference blocked: the host does not resolve from this environment and robots.txt and terms are unread; no score |
| results | `#/results` Dec 18 to 21, 2026 | the results page for Washington DC Union Station, reached from the home page search (its address carries a session) | 2026-12-31 | App measured; reference blocked as above; no score |
| quote | `#/quote` Medium Sedan, Pay Later | the quote page with extras, reached from a results card | 2026-12-31 | App measured; reference blocked as above; no score |
| checkout | `#/checkout` Medium Sedan, Pay Later | the checkout page, stopping before any booking | 2026-12-31 | App measured; reference blocked as above; no score |
| manage | `#/manage` (lookup form) | the reservation lookup form, empty, no lookup submitted, reached from "Manage" on the home page | 2026-12-31 | App measured; reference blocked as above; no score |
| confirmation, modify, cancel, account | `#/confirmation`, `#/manage/modify`, `#/manage/cancel`, `#/account` | need a real reservation or a real loyalty account | | N/A; their ordered sequences tied to MCP state are in `../browser/report.json` |

## Differences to the two verified captures (manual review, no score)

- Home (`original-home-1.png`): the original has a photo hero with the search
  panel over it, offers with pictures, a check-in section and locations. The
  App's Home now has the same parts in the same order: the hero (the bundled
  photo once `scripts/build-photos.cjs` has run, else "Photo not included"),
  the search panel, three offers each with a car photo slot (Pay Now prices,
  7 seat cars, Roadmere Rewards: only facts the rates and the account hold),
  "Already booked?" with a lookup by confirmation number and last name (the
  App has no online check-in, and the section says so) and the location with
  its address and what the prices include.
- Results (`original-results-1.png`): each card of the original shows the
  drive type, the fuel and the mileage ("2WD", "Gasoline", "UNLIMITED mi").
  The package holds the drive type only where the class name states it
  (Midsize SUV 2WD, Midsize SUV AWD, Standard 5 Passenger 2WD SUV,
  7 Passenger Std 2WD SUV, 7 Pass Std 4WD/AWD SUV) and the fuel and mileage
  only for the Midsize SUV 2WD, the one card in the capture; the cards show
  exactly those. Missing: drive type for the sedans, the pickup and the
  minivan, and fuel and mileage for the other ten classes, because no capture
  in the package shows them.

## What is here

| File | Content |
| --- | --- |
| `candidate.json` | `layout_facts.py` output for the five App pages, 1440 x 900 |
| `shots-app/` | The picture of each measured App page |
| `original-home-1.png`, `original-results-1.png` | Screenshots of the reference home page with its search panel and of a Washington DC Union Station results page (pickup Dec 9, 2026), carried over from the earlier package, which records them as captured from the live site on Dec 3, 2026 (510 x 660 pictures). These are the two pages the plan calls verified captures; whether these files are the captures of Dec 4, 2026 named in the plan cannot be confirmed from the files. Kept for manual review only: `layout_facts.py` reads a live page, not a picture. |

Removed in this version: the other earlier captures (`original-home-2` to
`original-home-9`, `original-results-2` to `original-results-6`), which are
further scrolled parts and blank frames of the same two pages, and the
screenshots of the removed React client.

Measured on 2026-12-31 (after the Home and result card changes) on the shared Web Host (`runtime/web/server.cjs`), Python
Playwright 1.66.1 driving Google Chrome for Testing 158.0.8127.88
(`--browser chrome`, headless), viewport 1440 x 900, settle 1200 ms (default).
Seed: the default frequent renter (Jordan Hale, `fixtures/seed-frequent.json`),
virtual time 2026-12-01 09:00 America/New_York.

```sh
node runtime/web/server.cjs --app roadmere --registry apps/roadmere/registry.json \
  --run layout-capture --state-dir <tmp> --port 8794
T="pd=2026-12-18&pt=10:00&rd=2026-12-21&rt=10:00&age=40"
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/roadmere/evidence/layout/candidate.json \
  --width 1440 --height 900 --browser chrome --shots apps/roadmere/evidence/layout/shots-app \
  --first "http://127.0.0.1:8794/#access=<printed token>" \
  home="http://127.0.0.1:8794/#/" \
  results="http://127.0.0.1:8794/#/results?$T" \
  quote="http://127.0.0.1:8794/#/quote?$T&cls=ICAR&rate=paylater" \
  checkout="http://127.0.0.1:8794/#/checkout?$T&cls=ICAR&rate=paylater" \
  manage="http://127.0.0.1:8794/#/manage"
```

Result line: `5 of 5 pages measured`.
