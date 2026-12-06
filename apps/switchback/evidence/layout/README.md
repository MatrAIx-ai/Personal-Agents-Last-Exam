# Layout comparison with Recreation.gov

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each
Switchback page beside the live Recreation.gov page it models, scored from 0 to 1 on the structures the browser laid
out (top bar, side rail, columns, content column, card grid, list rows, picture share). Pass mark: average 0.50 with
every expected pair scored.

**Result: average 0.98 over 5 pairs, pass. Every pair is compared on 9 of the 13 facts.** Before the first redesign
the pairs averaged 0.34 (fail); see [Before the redesign](#before-the-redesign).

| Pair | Switchback page | Recreation.gov page | Facts compared | Before | Round 4 | Now |
| --- | --- | --- | --- | --- | --- | --- |
| home | `/` | https://www.recreation.gov/ | 9 | 0.16 | 0.62 | 1.00 |
| search | `/search` | https://www.recreation.gov/search?q=Upper%20Pines | 9 | 0.45 | 0.93 | 1.00 |
| campground | `/camping/campgrounds/cedar-flat` | https://www.recreation.gov/camping/campgrounds/232447 | 9 | 0.40 | 0.96 | 1.00 |
| campsite | `/camping/campsites/cf-B10` | https://www.recreation.gov/camping/campsites/143 (Upper Pines, site 072) | 9 | 0.24 | 0.84 | 0.94 |
| rules | `/camping/campgrounds/cedar-flat`, then the Rules & Cancellations tab | https://www.recreation.gov/camping/campgrounds/232447, then the Rules & Cancellations tab | 9 | 0.44 | 0.80 | 0.97 |

"Before" and "Round 4" were scored against the reference pages of 2026-12-03 (campsite 75 and the
`/rules-reservation-policies` page for the last pair, which was then named `policy`); "Now" against this round's.
The facts compared are the ones at least one page of the pair has: here the top bar, the columns and the widest
column, the content start and width, the three list-row facts and the picture share. Neither page of any pair has a
side rail, and the card facts are compared only on home, whose rows of campgrounds are 460 px blocks on both sides.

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
| Rules shown with every workflow | `rules` |
| 2. Cart hold, preview and confirm | N/A: the cart and checkout need a signed-in Recreation.gov account |
| 3. Modify, cancel, late arrival (reservation detail) | N/A: reservation detail needs a signed-in account |
| Reservations list | N/A: "My Reservations" needs a signed-in account |
| Account payment methods (wallet) | N/A: the Digital Wallet needs a signed-in account |

The sign-in pages are left out of both facts files, as the skill asks; their Switchback pages exist and are covered
by `tests/browser.cjs` and `tests/clickthrough.cjs`. No help article stands in for a business page here.

**Why two references changed this round.** Round 4 decided campsite and policy on 6 facts each.

- *Campsite.* Campsite 75 (Upper Pines, site 017) is the campsite page template with a campground map over 540 px
  tall in its section stack, so the tool finds no list rows within the first 2400 px; with no rows, no cards and no
  side rail on that page, no Switchback page could be compared with it on more than 6 facts without adding a structure
  the live page lacks. Six other Upper Pines sites (090, 057, 072, 079, 008, 020) were measured the same way: same
  template, same top bar, columns (221 px menu and 939 px main), content start (60 px) and 28% picture share; on site 072 the
  section stack (Site Availability, Site Details, Allowable Equipment) measures as list rows of 368 px with 8 cells.
  Site 072 is the reference now: the same campground as the campground pair, and a page where the facts the template
  shares are all measurable.
- *Rules.* `/rules-reservation-policies` is one centred column of text with no pictures and no columns: 6 facts on
  any page. The rules a camper sees while booking are the campground page's Rules & Cancellations tab (a section list
  beside a Rule name / Description / When? table, then changes and cancellations), which Switchback now lays out the
  same way, so that tab is the pair: the same campground page on both sides, measured after clicking the tab
  (`--click 'rules=Rules & Cancellations'`). Switchback's own all-campgrounds rules page is unchanged and is covered by
  the browser and click-through checks.

## Eye pass: each page beside the live page at 1280 px

Each Switchback page was put beside a full-page capture of its live page at 1280 px wide and read top to bottom.

**Changed in this pass**

- **Home.** Two columns, as the reference: "Explore campgrounds near Boise, ID" is a 460 px list of campground rows
  (photo, region and distance, rating, starting price) beside the location drawing, where the reference has its
  destination list beside a map. The search card now holds photo tiles (the nearest campgrounds, name on a band over
  the photo) where the reference has its category tiles, and the two panels under it are photo panels like the
  reference's promotions.
- **Search.** Content column 525 px against the reference's 546 (was 746): the results are a 592 px column beside the
  location drawing.
- **Campground.** A three-photo gallery across the window at the top (was one photo), the Campsite List in a 750 px
  column beside the location drawing in the map's place, the rating row and description in a 718 px measure (reference
  715; was 931), and the Rules & Cancellations tab laid out as the reference's (see Pairs).
- **Campsite.** The drawn site plan is gone. Where the reference has its photo carousel, the page shows the
  campground's three photos one at a time with dots and Previous/Next, captioned as photos of the campground. The
  sections follow the reference's order and menu: Site Availability, Campground Location (the location drawing, where
  the reference has its campground map), Site Details, Allowable Equipment (the recorded vehicle length and whether
  checkout checks it), Need to Know. Picture share 26% against 28% (was 10%).
- **Margins.** Content starts at 48 px on home and rules, 56-66 px on the others, as the reference's 48-66 px (it was
  about 25 px further in).
- **Photos.** Three per campground (51 files in all, each from a different source photo), all US federal public-domain
  photographs from Wikimedia Commons, credited in `gui/web/photos/credits.json` with the licence read through the
  Commons API.

**Differences kept, and why**

- **No map.** The approved proposal excludes maps. Home, search, campground and campsite show a drawing of where the
  campgrounds lie relative to home, from their coordinates, captioned "Not a map: Switchback has no maps, roads or
  directions." It has no pan, zoom, pins or directions. On the campground page it is a plain panel; the reference's
  map is a full interactive map.
- **No Save (favourite).** Not one of the approved tools, so no heart over the photos and no Favorite link.
- **Campgrounds only.** The reference home's tiles are categories (Camping & Lodging, Tickets & Tours, Permits and
  others) and its explorer covers every kind of recreation; Switchback's tiles and rows are campgrounds. The minimal
  fixture has three campgrounds, so three tiles, not eight, and three explorer rows, not five.
- **Photos are of the campground.** The reference shows each campsite's own photos; no photo of a Switchback site
  exists, so the campsite page shows the campground's photos and says so. There is no "View Photos" gallery page.
- **Fewer sites and site facts.** The minimal fixture's campground has 6 sites, so its Campsite List ends where the
  reference's goes on for 200+ rows; Site Details and Allowable Equipment list only the proposal's site attributes
  (no check-in time, driveway or equipment types).
- **No reviews or seasons tabs.** Ratings are shown, but there are no Seasons & Fees, Facility Information or Ratings
  & Reviews tabs: Switchback's tabs are Campsite List, Site Details, Rules & Cancellations and Alerts.

## How it was measured

| Item | Value |
| --- | --- |
| App commit | `fe4da37` (branch `proposal/env-switchback`); the measured pages are the ones in that commit |
| Host | public runtime 1.6.0, business Web Host `runtime/web/server.cjs`, started by `apps/switchback/examples/web-demo.cjs` |
| Browser | Google Chrome 158.0.8127.108 (`--browser chrome`), driven by Playwright 1.56.0 (Python), headless |
| Viewport and settle | 1280 x 900 CSS px, settle 4000 ms after load, on both sides |
| Run and account | run `layout`, fixture `fixtures/minimal.json` at its clock 2027-05-20 09:00 -07:00, account `sb-dana` (Dana Okafor, synthetic); no writes before measuring |
| Reference capture | live pages, measured on 2026-12-06 (01:46 UTC) from this machine, no sign-in, no cookies set |
| Raw material | reference and app pictures, the full-page captures used for the eye pass and the downloaded original photos are kept outside the repository in `~/dev/PersonalAgentEval/gui-raw/switchback/` |

Commands (from the repository root; `PY` is a Python with Playwright 1.56.0, `S` the skill's `scripts/` folder):

```sh
S=skills/env/skills/gui-layout-compare/scripts
node apps/switchback/examples/web-demo.cjs --fixture minimal --run layout --state-dir /tmp/sb-layout --port 8790
#   prints the access link, http://127.0.0.1:8790/#access=<token>

# step 2: measure both sides
$PY $S/layout_facts.py reference.json --width 1280 --height 900 --settle-ms 4000 --shots shots-ref \
  home=https://www.recreation.gov/ search='https://www.recreation.gov/search?q=Upper%20Pines' \
  campground=https://www.recreation.gov/camping/campgrounds/232447 campsite=https://www.recreation.gov/camping/campsites/143 \
  rules=https://www.recreation.gov/camping/campgrounds/232447 --click 'rules=Rules & Cancellations'
$PY $S/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first 'http://127.0.0.1:8790/#access=<token>' \
  home=http://127.0.0.1:8790/ search=http://127.0.0.1:8790/search \
  campground=http://127.0.0.1:8790/camping/campgrounds/cedar-flat campsite=http://127.0.0.1:8790/camping/campsites/cf-B10 \
  rules=http://127.0.0.1:8790/camping/campgrounds/cedar-flat --click 'rules=Rules & Cancellations'

# step 3: score and write the report page
$PY $S/layout_compare.py reference.json candidate.json --title "Switchback and Recreation.gov" --report report > layout-compare.txt
```

## Before the redesign

The before-redesign facts are committed in [`before/`](before): [`before/candidate-before.json`](before/candidate-before.json),
measured on 2026-12-03 against the pages at `2d92d8d` (the merge of `main` before the first redesign) with the old
fragment routes (`/#/search`, `/#/facility/cedar-flat`, `/#/site/cf-B10`, `/#/policy/cedar-flat`, and the search
page standing in for home, which that version did not have), and the reference it was scored against,
[`before/reference-2026-12-03.json`](before/reference-2026-12-03.json) (round 4's `reference.json`, unchanged).
This reproduces the before figure, 0.34 (home 0.16, search 0.45, campground 0.40, campsite 0.24, policy 0.44):

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/switchback/evidence/layout/before/reference-2026-12-03.json \
  apps/switchback/evidence/layout/before/candidate-before.json --no-report
```

Scored against this round's reference instead (campsite 143, and the old policy page against the Rules &
Cancellations tab), the same before pages average 0.32 (home 0.16, search 0.45, campground 0.40, campsite 0.17,
rules 0.42).

Personal data: the facts files and the report hold layout numbers, page titles and screenshots of public pages and of
synthetic App data only; nothing signed in.
