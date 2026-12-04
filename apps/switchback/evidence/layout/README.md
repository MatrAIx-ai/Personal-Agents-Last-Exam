# Layout comparison with Recreation.gov

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each
Switchback page beside the live Recreation.gov page it models, scored from 0 to 1 on the structures the browser laid
out (top bar, side rail, columns, content column, card grid, list rows, picture share). Pass mark: average 0.50 with
every expected pair scored.

**Result: average 0.83 over 5 pairs, pass.** Before this round's redesign the same pairs averaged 0.34 (fail).

| Pair | Switchback page | Recreation.gov page | Before | After |
| --- | --- | --- | --- | --- |
| home | `/` | https://www.recreation.gov/ | 0.16 | 0.62 |
| search | `/search` | https://www.recreation.gov/search?q=Upper%20Pines | 0.45 | 0.93 |
| campground | `/camping/campgrounds/cedar-flat` | https://www.recreation.gov/camping/campgrounds/232447 | 0.40 | 0.96 |
| campsite | `/camping/campsites/cf-B10` | https://www.recreation.gov/camping/campsites/75 | 0.24 | 0.84 |
| policy | `/rules-reservation-policies/cedar-flat` | https://www.recreation.gov/rules-reservation-policies | 0.44 | 0.80 |

The report page, [`report/index.html`](report/index.html), shows each pair side by side with its structure table;
[`layout-compare.txt`](layout-compare.txt) is the same in text. [`reference.json`](reference.json) and
[`candidate.json`](candidate.json) are the measured facts (the `shot` paths in them name the raw pictures, kept outside
the repository; the report holds its own copies).

## Pairs

One pair per web workflow, from the App's evidence pairs (`../README.md`), plus the entry page:

| Workflow | Pair |
| --- | --- |
| Entry (home) | `home` |
| 1. Search and availability | `search`, `campground`, `campsite` |
| 4. Conditions and alerts (shown on the campground page) | `campground` (the same pair) |
| Rules shown with every workflow | `policy` |
| 2. Cart hold, preview and confirm | N/A: the cart and checkout need a signed-in Recreation.gov account |
| 3. Modify, cancel, late arrival (reservation detail) | N/A: reservation detail needs a signed-in account |
| Reservations list | N/A: "My Reservations" needs a signed-in account |
| Account payment methods (wallet) | N/A: the Digital Wallet needs a signed-in account |

The sign-in pages are left out of both facts files, as the skill asks; their Switchback pages exist and are covered
by `tests/browser.cjs` and `tests/clickthrough.cjs`. No help article stands in for a business page here.

## Differences kept, and why

- **Map.** The reference's search page has a map on the right and its campground and campsite pages have a campground
  map. The approved proposal excludes maps, so Switchback shows, in the search page's right-hand column, a drawing of
  where the listed campgrounds lie relative to home, computed from their coordinates and captioned "Not a map:
  Switchback has no maps, roads or directions." It has no pan, zoom, pins or directions. The campground and campsite
  pages have no map section, which is part of the remaining gap in their picture share.
- **Photos.** One public-domain federal photo per campground (credited in `gui/web/photos/credits.json`) instead of
  the reference's photo galleries; the campsite page shows a site plan drawn from the site record where the
  reference shows the site's photo, captioned as not a photo. The campsite pair's picture share is 10% against 28%.
- **Home.** The reference home has category tiles (Camping, Tickets, Permits, Passes and others), a campground
  explorer and a map of destinations. Switchback has campgrounds only, so its home has the search card over a photo
  banner, campgrounds near home as cards, upcoming trips and two panels. The card heights differ (the reference's
  measured cards are its category tiles) and the minimal fixture has three campgrounds, so three cards across, not four.
- **Save (favourite).** Not offered on any page: not one of the approved tools.
- **Rules page.** The rows the tool measures on Switchback's rules page are the rule paragraphs (one cell); on the
  reference they are definition rows (two cells). Both pages are one centred column of about 830 px.

## How it was measured

| Item | Value |
| --- | --- |
| App commit | `aeffbba` (branch `proposal/env-switchback`); the measured pages are the ones in that commit |
| Host | public runtime 1.6.0, business Web Host `runtime/web/server.cjs`, started by `apps/switchback/examples/web-demo.cjs` |
| Browser | Google Chrome 158.0.8127.107 (`--browser chrome`), driven by Playwright 1.56.0 (Python), headless |
| Viewport and settle | 1280 x 900 CSS px, settle 4000 ms after load, on both sides |
| Synthetic run and account | run `layout`, fixture `fixtures/minimal.json` at its clock 2027-05-20 09:00 -07:00, account `sb-dana` (Dana Okafor, synthetic); no writes before measuring |
| Reference capture | live pages, measured on 2026-12-03 (11:54 UTC) from this machine, no sign-in, no cookies set |
| Raw material | reference and app pictures, the before-redesign facts and report, and the downloaded original photos are kept outside the repository in `~/dev/PersonalAgentEval/gui-raw/switchback/` |

| Pair | Switchback URL (origin `http://127.0.0.1:8790`) | Reference URL |
| --- | --- | --- |
| home | `/` | https://www.recreation.gov/ |
| search | `/search` | https://www.recreation.gov/search?q=Upper%20Pines |
| campground | `/camping/campgrounds/cedar-flat` | https://www.recreation.gov/camping/campgrounds/232447 |
| campsite | `/camping/campsites/cf-B10` | https://www.recreation.gov/camping/campsites/75 |
| policy | `/rules-reservation-policies/cedar-flat` | https://www.recreation.gov/rules-reservation-policies |

Commands (from the repository root; `PY` is a Python with Playwright 1.56.0, `S` the skill's `scripts/` folder):

```sh
S=skills/env/skills/gui-layout-compare/scripts
node apps/switchback/examples/web-demo.cjs --fixture minimal --run layout --state-dir /tmp/sb-layout --port 8790
#   prints the access link, http://127.0.0.1:8790/#access=<token>

# step 2: measure both sides
$PY $S/layout_facts.py reference.json --width 1280 --height 900 --settle-ms 4000 --shots shots-ref \
  home=https://www.recreation.gov/ search='https://www.recreation.gov/search?q=Upper%20Pines' \
  campground=https://www.recreation.gov/camping/campgrounds/232447 campsite=https://www.recreation.gov/camping/campsites/75 \
  policy=https://www.recreation.gov/rules-reservation-policies
$PY $S/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first 'http://127.0.0.1:8790/#access=<token>' \
  home=http://127.0.0.1:8790/ search=http://127.0.0.1:8790/search \
  campground=http://127.0.0.1:8790/camping/campgrounds/cedar-flat campsite=http://127.0.0.1:8790/camping/campsites/cf-B10 \
  policy=http://127.0.0.1:8790/rules-reservation-policies/cedar-flat

# step 3: score and write the report page
$PY $S/layout_compare.py reference.json candidate.json --title "Switchback and Recreation.gov" --report report > layout-compare.txt
```

The before scores were measured the same way on 2026-12-03 against the pages at `2d92d8d` (the merge of `main`
before the redesign), with the old fragment routes (`/#/search`, `/#/facility/cedar-flat`, `/#/site/cf-B10`,
`/#/policy/cedar-flat`, and the search page standing in for home, which that version did not have).

Personal data: the facts files and the report hold layout numbers, page titles and screenshots of public pages and of
synthetic App data only; nothing signed in.
