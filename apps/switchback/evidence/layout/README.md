# Layout comparison with Recreation.gov

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each
Switchback page beside the live Recreation.gov page it models, scored from 0 to 1 on the structures the browser laid
out (top bar, side rail, columns, content column, card grid, list rows, picture share). Pass mark: average 0.50 with
every expected pair scored.

**Result: average 0.96 over 6 pairs, complete, pass. Five pairs are compared on 9 of the 13 facts, the standalone
rules page on 6** (one column of text with no pictures on both sides, so those six facts are that page's whole
comparison). Before the first redesign the same pages averaged 0.34 (fail) over all six pairs; see
[Before the redesign](#before-the-redesign).

| Pair | Switchback page | Recreation.gov page | Facts compared | Before | Round 5 | Round 6 | Now |
| --- | --- | --- | --- | --- | --- | --- | --- |
| home | `/` | https://www.recreation.gov/ | 9 | 0.16 | 1.00 | 1.00 | 1.00 |
| search | `/search` | https://www.recreation.gov/search?q=Upper%20Pines | 9 | 0.45 | 1.00 | 0.99 | 1.00 |
| campground | `/camping/campgrounds/cedar-flat` | https://www.recreation.gov/camping/campgrounds/232447 | 9 | 0.40 | 1.00 | 1.00 | 1.00 |
| campsite | `/camping/campsites/cf-B10` | https://www.recreation.gov/camping/campsites/143 (Upper Pines, site 072) | 9 | 0.17 | 0.94 | 0.94 | 0.80 |
| rules | `/camping/campgrounds/cedar-flat`, then the Rules & Cancellations tab | https://www.recreation.gov/camping/campgrounds/232447, then the Rules & Cancellations tab | 9 | 0.42 | 0.97 | 0.97 | 0.97 |
| policy | `/rules-reservation-policies/cedar-flat` | https://www.recreation.gov/rules-reservation-policies | 6 | 0.44 | not measured | 1.00 | 1.00 |

"Before" is the before-redesign pages scored against the round 6 reference pages (all six pairs, complete; the
command is under [Before the redesign](#before-the-redesign)). "Round 5" is the submission at `ab528b7`, which had no
`policy` pair; "Round 6" the one at `d0562c8` (average 0.98). "Now" is this round. The reference facts measured this
round are identical to round 6's on all six pairs: the live pages did not change between 2026-12-06 and 2026-12-08.
The facts compared are the ones at least one page of the pair has: the top bar, the columns and the widest column,
the content start and width, the three list-row facts and the picture share; on `policy`, the top bar, the content
start and width and the three list-row facts. Neither page of any pair has a side rail, and the card facts are
compared only on home, whose rows of campgrounds are 460 px blocks on both sides.

**2026-12-22, published names.** A line under a campground's photos now says that they may show other public
campgrounds. The six pages were measured again at `207d132d` on the minimal fixture against the same reference facts:
every score is unchanged (average 0.96). The campground page is 24 px longer, and the picture share goes from 34% to
33% there (reference 27%) and stays at 19% on the rules tab. Nothing else moved.

**2026-12-28, published charges and page changes.** The six pages were measured again at `246488ea` on the minimal
fixture against the same reference facts (the live pages were not loaded): every score is unchanged (average 0.96).
Facts that moved: on search the content width 499 to 557 px (reference 546) and cells per row 5 to 6 (reference 6);
on the campground the content width 719 to 721 px (reference 715) and its start 58 to 56 px (reference 59); on the
rules tab the median row height 64 to 84 px (reference 73) and the picture share 19% to 18% (reference 15%); the
campsite's content width 938 to 930 px (reference 901); the policy page's 822 to 819 px (reference 831).

**Round 9.** The pages changed by review 9's points (Explore badge, "Search Results" in Title Case, the
campground's expand, (i) and refresh controls, the campsite's Booking Window disclosure and Enter Dates, the closure
notices) were measured again at `a35f658`; every score is unchanged (average 0.96). The final GUI commit, `8268bd3`, changes
only the wording of a closure's status on the Alerts tab, which no measured page shows (the minimal fixture has no
closures). Two facts moved: the campground's
content width 715 to 719 px (reference 715) and the campsite's 930 to 938 px (reference 901). The reference facts are
round 7's, measured on 2026-12-08, and were not measured again: loading the live pages makes them call their own
`/api`, which this round does not request. The campsite's Need to Know list was not restyled for the number (see
below).

**Changes from round 6, and why.**

- *campsite, 0.94 to 0.80.* The reviewer asked for the dates to be entered from the booking bar's Enter Dates
  instead of a form under the calendar. Without that form the page is 238 px shorter (2738 against 2976 px), and the
  Need to Know list (five one-line items, 820 px wide, 40 px tall) now starts inside the first 2400 px the tool reads.
  Five items outnumber the section stack (four sections of one width, under 60% of the window tall), so the tool reads that list as the page's
  list rows (40 px with 1 cell) where it read the section stack (272 px with 5 cells) against the reference's
  368 px with 8. Every other campsite fact is unchanged or closer (content width 930 against 901, was 880). The list
  was not restyled to escape the measurement: it is the same list as before, and the reference's own page is long
  enough that its Need to Know falls below 2400 px.
- *search, 0.99 to 1.00.* The bar lost its Search sites button and its two date inputs for one Add Dates field; the
  row facts are unchanged.
- *rules, unchanged at 0.97.* The shorter What Checkout Checks row brings the median row to 64 px (was 83) against
  the reference's 73.
- *home and campground* stay at 1.00 after the Explore chip, count and page buttons, the Accessible camping checkbox
  and the toolbar's grid / list switch.

**Changes from round 5 to round 6, and why.**

- *search, 1.00 to 0.99.* The review asked for the result rows without the site-mix line ("6 sites, 3 with power")
  and the policy and offset line. Without them a row is 234 px tall, as the reference's (was 287), and its text sits
  in 5 columns where the reference's has 6 (it was 6 with the two lines): the 6th was the site-mix line's own column.
  The content width is 499 px against 546 (was 525). Nothing was added back to win the point.
- *policy, new.* The standalone rules page, compared on its six facts. The rules are now rows of the same kind as the
  fees and definitions above them (the rule's name, then the rule said to the camper), as the reference lays out its
  definitions, so the list rows measure 88 px with 2 cells on both sides.
- *campsite and rules* are unchanged in score. Campsite stays at 0.94 for the reason given under Pairs: the
  reference's section stack (Site Availability, Site Details, Allowable Equipment) measures 368 px with 8 cells, and
  Switchback's 272 px with 5, because the site has the proposal's six attributes rather than the reference's longer
  detail list. On the rules tab the content starts at 48 px against 60 and is 1120 px wide against 1053.

The report page, [`report/index.html`](report/index.html), shows each pair side by side with its structure table;
[`layout-compare.txt`](layout-compare.txt) is the same in text. [`reference.json`](reference.json) and
[`candidate.json`](candidate.json) are the measured facts (the `shot` paths in them name the raw pictures, kept outside
the repository; the report holds its own copies).

## Pairs

One pair per web workflow, from the App's evidence pairs (`../README.md`), plus the entry page and the standalone
rules page:

| Workflow | Pair |
| --- | --- |
| Entry (home) | `home` |
| 1. Search and availability | `search`, `campground`, `campsite` |
| 4. Conditions and alerts (shown on the campground page) | `campground` (the same pair) |
| Rules shown with every workflow | `rules` (the campground's Rules & Cancellations tab) and `policy` (the standalone rules page) |
| 2. Cart hold, preview and confirm | N/A: the cart and checkout need a signed-in Recreation.gov account |
| 3. Modify, cancel, late arrival (reservation detail) | N/A: reservation detail needs a signed-in account |
| Reservations list | N/A: "My Reservations" needs a signed-in account |
| Account payment methods (wallet) | N/A: the Digital Wallet needs a signed-in account |

The sign-in pages are left out of both facts files, as the skill asks; their Switchback pages exist and are covered
by `tests/browser.cjs` and `tests/clickthrough.cjs`. No help article stands in for a business page here.

**Why two references changed in round 5.** Round 4 decided campsite and policy on 6 facts each.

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
  (`--click 'rules=Rules & Cancellations'`). Since this round the standalone page is also back as its own pair,
  `policy`, `/rules-reservation-policies/cedar-flat` against `/rules-reservation-policies`, compared on the six facts
  such a page has; a reviewer pointed out that six facts are that page's whole comparison, not a shortfall.

## Eye pass: each page beside the live page at 1280 px

Each Switchback page was put beside a full-page capture of its live page at 1280 px wide and read top to bottom.

**Changed in round 9** (the reviewer's third read by eye)

- **Home.** Each Explore photo carries a small "Campground" category badge. The reference's chat bubble is a support
  chat Switchback does not have, so it is not added.
- **Search.** "Search Results near ..." in Title Case. The agency line under each name and the "Provide Feedback" link
  have no counterpart: no record names a managing agency, and the feedback survey is not a Switchback service.
- **Campground.** An expand control at the bar's right (the list takes the whole width and shows fourteen nights), and
  beside the pagers an (i), which opens the letter key under the table, and a refresh button, which reads the nights
  again. Only the closures in force and the upcoming ones are notices above the photos; past ones are under Alerts.
- **Campsite.** A closed "Booking Window" disclosure under the legend in place of the sentence. Enter Dates, with no
  dates, moves the page to the Site Availability calendar and focuses its heading, as a headless capture of the
  reference's campsite page showed (kept in `gui-raw/switchback/r9/campsite-dates/`, every `/api`, `/account` and
  `/cart` request aborted).
- **Rules tab.** No change.

**Changed in round 7** (the reviewer's second read by eye)

- **Search bar.** No search button: the fields run the search. One "Add Dates" field opens the arrival and departure
  in place of two native date inputs.
- **Campground.** The five-day back button is greyed alone (no sentence under it), "Next Available" sits between the
  two paging buttons, and the "Back to search results" link above the chip is gone. A grid / list switch sits beside
  the paging, as on the reference; it shows the same sites as the matrix or as a list. The reference's availability
  alert (the bell) is not added: alerting when a site frees up would need notifications outside the proposal.
- **Campsite.** The photo stands alone, with a small ‹ n of 3 › pill over its corner in place of the caption, dots and
  buttons under it. The calendar months turn with ‹ › arrows beside the month names (no sentence), its legend is four
  coloured squares, and dates are entered from the booking bar's Enter Dates, which opens them above the bar, in place
  of a form under the calendar.
- **Rules tab and rules page.** Rule names in Title Case, "All Year", whole-dollar fees ("$10"); the What Checkout
  Checks row is two short sentences that end on what is listed and not checked. On the rules page the campground
  picker is a menu like Sort by.
- **Home.** Explore rows carry the name, place and distance only, under a location chip with a count, five rows a page
  with page buttons. An "Accessible camping" checkbox beside the tabs keeps the campgrounds with an accessible site.

**Changed in round 6** (the reviewer's read of the pages beside the live ones)

- **Header.** The right side is a search box, Help, the account holder's name (Sign Up / Log In on the reference) and
  a menu button that opens the navigation; the band above it carries only the product line (the status line is read
  to screen readers only).
- **Home.** The search card opens with a tab row (Explore All, Nearest First, Lowest Price, Top Rated) and one search
  field with a SEARCH button. The tile grid has one column per tile up to four, so three campgrounds fill the row.
- **Search.** Rows drop the site-mix line and the policy and offset line; prices are whole dollars ("$36",
  "$22 – $42"); Sort by is a menu button with a list, not a native select.
- **Campground.** The month over the date columns ("MAY"); a bar with the date range and a site search; Sort and
  Filters on the left and the five-day paging on the right; no legend row above the table (the letter key is a
  closed "What the letters mean" panel under it).
- **Campsite.** Attribute cards named as the reference's ("Pets Allowed", "RV or Trailer (Max length 40 ft.)",
  "50 Amp Electric Hookup", "Drive-Up Site", "Up to 8 People"); the part-of line is the campground and region, with no
  price and no offset; the chip reads CAMPING.
- **Rules.** On the tab and on the rules page each rule is said to the camper ("You may reserve a night up to 180
  days ahead. Each night opens for reservations at 7:00 AM campground time"), with the figures read from the rule
  `policy.get` returns; the tool's own text is unchanged.
- **Times.** No page prints a UTC offset. Times are the campground's local time, as the reference's carry no offset;
  the footer says so once.

**Changed in round 5**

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
| App commit | `207d132d` (branch `proposal/env-switchback`; candidate measured 2026-12-22); the measured pages are the ones in that commit. Round 9 measured `a35f658`, round 7 `fc4be26` |
| Host | public runtime 1.6.0, business Web Host `runtime/web/server.cjs`, started by `apps/switchback/examples/web-demo.cjs` |
| Browser | Google Chrome 158.0.8127.108 (`--browser chrome`), driven by Playwright 1.56.0 (Python), headless |
| Viewport and settle | 1280 x 900 CSS px, settle after load 4000 ms for the reference and 2500 ms for the 2026-12-22 candidate (local pages, idle well before that) |
| Run and account | run `layout`, fixture `fixtures/minimal.json` at its clock 2027-05-20 09:00 -07:00, account `sb-dana` (Dana Okafor, invented); no writes before measuring |
| Reference capture | live pages, measured on 2026-12-08 (18:18 UTC) from this machine, no sign-in, no cookies set; the paths measured are allowed by recreation.gov's robots.txt. Round 9 and 2026-12-22 re-scored against these same facts and did not load the live pages again |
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
  rules=https://www.recreation.gov/camping/campgrounds/232447 policy=https://www.recreation.gov/rules-reservation-policies \
  --click 'rules=Rules & Cancellations'
$PY $S/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first 'http://127.0.0.1:8790/#access=<token>' \
  home=http://127.0.0.1:8790/ search=http://127.0.0.1:8790/search \
  campground=http://127.0.0.1:8790/camping/campgrounds/cedar-flat campsite=http://127.0.0.1:8790/camping/campsites/cf-B10 \
  rules=http://127.0.0.1:8790/camping/campgrounds/cedar-flat policy=http://127.0.0.1:8790/rules-reservation-policies/cedar-flat \
  --click 'rules=Rules & Cancellations'

# step 3: score and write the report page
$PY $S/layout_compare.py reference.json candidate.json --title "Switchback and Recreation.gov" --report report > layout-compare.txt
```

Both measuring commands take `--browser chrome` (the default). Re-scoring the committed facts files with the skill
reproduces `layout-compare.txt` byte for byte (from the repository root):

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/switchback/evidence/layout/reference.json \
  apps/switchback/evidence/layout/candidate.json --no-report | cmp - apps/switchback/evidence/layout/layout-compare.txt
```

## Before the redesign

The before-redesign facts are committed in [`before/`](before): [`before/candidate-before.json`](before/candidate-before.json),
measured on 2026-12-03 against the pages at `2d92d8d` (the merge of `main` before the first redesign) with the old
fragment routes (`/#/search`, `/#/facility/cedar-flat`, `/#/site/cf-B10`, `/#/policy/cedar-flat`, and the search
page standing in for home, which that version did not have). That version had one rules page, which stood for both
the rules tab and the standalone rules page, so the file names its pairs as this round's reference does: `rules` and
`policy` both hold the facts of `/#/policy/cedar-flat` (until round 5 the pair was named `policy` only). Scored
against this round's [`reference.json`](reference.json), complete over all six pairs, the before pages average 0.34
(home 0.16, search 0.45, campground 0.40, campsite 0.17, rules 0.42, policy 0.44; fail):

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/switchback/evidence/layout/reference.json \
  apps/switchback/evidence/layout/before/candidate-before.json --no-report --quiet
```

The figure round 5 reported, 0.32 over five pairs, was this comparison without the `policy` pair; with the pair
named `policy` in the before file and `rules` in the reference it could not be reproduced (it gave 0.30 over four
pairs, incomplete), which is why the pair is renamed.

The original before figure, 0.34 over five pairs against the reference pages of 2026-12-03
([`before/reference-2026-12-03.json`](before/reference-2026-12-03.json), round 4's `reference.json`, unchanged;
home 0.16, search 0.45, campground 0.40, campsite 0.24, policy 0.44), is the same facts under their round 4 names,
which the commit before this round still holds:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/switchback/evidence/layout/before/reference-2026-12-03.json \
  <(git show ab528b7:apps/switchback/evidence/layout/before/candidate-before.json) --no-report --quiet
```

Personal data: the facts files and the report hold layout numbers, page titles and screenshots of public pages and of
App fixture data only (a real public catalogue and an invented account); nothing signed in.
