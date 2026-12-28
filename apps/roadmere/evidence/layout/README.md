# Layout evidence (gui-layout-compare)

**Status: incomplete. Only the App side is measured; no reference page was
measured and no score is claimed.**

The plan asks for five scored pairs (home and search, results, quote with
extras, checkout, and the reservation lookup form on the manage page)
measured with `skills/env/skills/gui-layout-compare/` against the live
reference car rental website (named in `contribution/dataset.json`). The
build environment used for this version cannot reach that website, and the
review asked for no further requests to it, so no reference page was opened:
there is no `reference.json`, `layout_compare.py` was not run, and there is no
`layout-compare.txt` and no `report/`. A layout run with missing reference
pages is incomplete by the skill's rule, and no score is given or estimated.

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

Measured on 2026-12-28 on the shared Web Host (`runtime/web/server.cjs`), Python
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

## Pairs

| Pair | App page | Reference page | Status |
| --- | --- | --- | --- |
| home | `#/` | the reference home page with the car search panel | App measured; reference not opened; no score |
| results | `#/results` Dec 18 to 21, 2026 | the reference results page for Washington DC Union Station | App measured; reference not opened; no score |
| quote | `#/quote` Medium Sedan, Pay Later | the reference quote page with extras | App measured; reference not opened; no score |
| checkout | `#/checkout` Medium Sedan, Pay Later | the reference checkout page, stopping before any booking | App measured; reference not opened; no score |
| manage | `#/manage` (lookup form) | the reference reservation lookup form, empty, no lookup submitted | App measured; reference not opened; no score |
| confirmation, modify, cancel, account | `#/confirmation`, `#/manage/modify`, `#/manage/cancel`, `#/account` | need a real reservation or a real loyalty account | N/A; their ordered sequences tied to MCP state are in `../browser/report.json` |
