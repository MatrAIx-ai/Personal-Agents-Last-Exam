# Crossway layout comparison

Output of the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`) for Crossway's public-facing pages
against the live E-ZPass New York site. Open [`report/index.html`](report/index.html) for the two pictures of each
pair side by side with their structure table; [`layout-compare.txt`](layout-compare.txt) is the same result as text.

| Pair | Crossway page | Live reference page | Score |
| --- | --- | --- | --- |
| pay | `/pay` (Manage and Pay Violation Notices) | https://www.e-zpassny.com/tbm/pay-toll ("Manage & Pay Toll Bill/Violation") | 0.66 |
| rates | `/rates` (Rates and Policies) | https://www.e-zpassny.com/ezpass/plans ("E-ZPass Plans") | 0.72 |
| | | **average over 2 pairs, pass mark 0.50** | **0.69, pass** |

Before this round the same two pairs scored 0.17 (pay) and 0.32 (rates), average 0.25, measured the same way on the
merge commit `b048137` (the old pages `#pay` and `#policies`, with a side navigation).

## Pages not scored, and why

- **Home page.** Crossway's home page (`/`) follows the live home page, https://www.e-zpassny.com/ (alert band, a
  photo hero with four quick links, a reminder band, an app or account strip, a grey footer). Both were measured
  ([`home/`](home/): the two facts files and the two pictures), but the live home page has no content column, card
  grid or list row of the kinds the tool measures, so it cannot be scored: kept out of both scored lists and left to
  manual review with the pictures.
- **Every signed-in page** (account overview, toll activity, statements, vehicles and tags, add funds, violation
  notices, disputes): N/A. These are behind sign-in on the original and the author has no E-ZPass account, so there is
  no live page to measure. The signed-in images in `../reference/` (Tolls NY and PA Toll Pay App Store screenshots,
  the Indiana Toll Road and WSDOT guides) are for manual review only and are not layout references. The public
  dispute and help pages are help articles, which may not stand in for a business page.

## How it was measured

- **App:** commit `d83757ad74a6951b2dffe318c738f6a4324b013c` (app version 0.4.0), served by the shared business Web
  Host `runtime/web/server.cjs` (blob `3a19fa296b8987d85f331974422df14b0b47e856`, runtime 1.6.0), run id `layout`,
  profile `sandbox`, synthetic seed `dani` (`fixtures/minimal.json`) at its clock, Nov 2, 2026, 9:00 AM EST. The
  account is synthetic; no real person's data is shown.
- **Browser:** Google Chrome 158.0.8127.107 through Playwright 1.56.0 (Python 3.11.11), viewport 1280x900, settle
  time 4000 ms, the same on both sides.
- **Captured:** 2026-12-03, 12:10 UTC, both sides in the same run; the reference pages were the live pages.
- **Raw material** (the measurement folders with the original picture names, earlier runs, the baseline) stays
  outside the repository in `~/dev/PersonalAgentEval/gui-raw/crossway/`.

Commands, from a folder outside the repository, with the Host started from the repository root as
`node runtime/web/server.cjs --app crossway --registry apps/crossway/web-registry.json --run layout --port 4318`
(it prints the access URL):

```sh
S=skills/env/skills/gui-layout-compare/scripts   # in the repository
python3 $S/layout_facts.py reference.json --width 1280 --height 900 --settle-ms 4000 --shots shots-ref \
  pay=https://www.e-zpassny.com/tbm/pay-toll rates=https://www.e-zpassny.com/ezpass/plans
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first "http://127.0.0.1:4318/#access=<token>" pay=http://127.0.0.1:4318/pay rates=http://127.0.0.1:4318/rates
python3 $S/layout_facts.py home-reference.json --width 1280 --height 900 --settle-ms 4000 --shots shots-ref \
  home=https://www.e-zpassny.com/
python3 $S/layout_facts.py home-candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first "http://127.0.0.1:4318/#access=<token>" home=http://127.0.0.1:4318/
python3 $S/layout_compare.py reference.json candidate.json --title "Crossway and the E-ZPass New York public pages" > layout-compare.txt
```

The `shot` paths inside the facts files name the measurement folders; the report has its own copies of the pictures
in `report/shots/`, and the home pictures are `home/reference-home.jpg` and `home/candidate-home.jpg`.

## What the rows say

- **pay:** the two search cards (by notice number, by plate) sit where the original's do, at the same column width
  and top bar. The list row facts count against it: Crossway shows the account's open notices under the cards,
  because a signed-in holder has them, where the public page shows nothing until a search.
- **rates:** the same frame and content width. The original's rows are text paragraphs (one plan each); Crossway's
  are table rows of rates by plaza and class, so row height and cells per row differ.
