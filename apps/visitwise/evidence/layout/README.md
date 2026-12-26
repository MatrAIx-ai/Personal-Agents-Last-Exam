# Visitwise layout comparison and GUI checks

Five Visitwise pages were measured against five saved Zocdoc pages with the `gui-layout-compare` skill
(`skills/env/skills/gui-layout-compare`) at three window sizes: 1920 × 1080, 1280 × 800 (the width at which the 12-21
review set the pages side by side) and 390 × 844 (a phone). On the v2 dev seed the result is **average 0.89 over 5
pages at 1920, 0.89 over 5 pages at 1280 and 0.87 over 4 pages at 390, pass mark 0.50: pass** at every width (round
1, at 1920 on the v1 seed: 0.89). Every Visitwise page is now laid out at the window's width, at 390 as well, so the
review's 390 px item is closed. The rows at 1280 and 390 are in [At 1280 and 390 px](#at-1280-and-390-px).

The measurements were taken on the v2 dev seed, `seeds/seed-1.json` (schema `visitwise.seed.v2`, sha256
`70373e9e5a55d1562a49c899ad345064ba2d24d96eb5d840bca14372dec6992a`, 365,095 bytes), loaded through the Infra MCP on
fresh state with `node apps/visitwise/gui/serve.cjs`, in Chromium 141 (Playwright 1.56). The code measured is the
submission commit `07aa2ad31a658afd2a69877d23eac0b3c2e95634`, in a clean clone of it, as part of the official run
([`../runs/README.md`](../runs/README.md)), so nothing but the package was served. The profile measured is `prv-z12637`, a pediatrician with a
published photo and two offices; the results and specialty pages are for pediatricians near the household's ZIP,
90034. Each page is in its natural state: nothing was typed or filtered to stage a comparison. The dev seed holds 25
clinicians, 7 of them pediatricians, and the default search near 90034 finds 3 of those: several rows below are about
that short list, and the county-size seeds will be measured again when they land.

The pass rule set for this comparison is by eye: set beside Zocdoc's, each page reads as the same page at a glance,
with Visitwise's own brand, words, pictures and data. The last column gives that verdict and the differences that
remain, with their reasons. The table is at 1920 × 1080. The side-by-side report,
[`report/index.html`](report/index.html), shows each pair at 1920 with both pages whole and every fact row. Its
Zocdoc pictures are the redacted ones in `shots-ref/` (see [Reference pictures](#reference-pictures)); its Visitwise
pictures are `shots-app-full/<pair>.jpg`.

| Pair | Visitwise page | Reference archive | Round 1 | Now (similarity) | Worst rows now | Reads as the same page |
| --- | --- | --- | --- | --- | --- | --- |
| home | `/` | `home.mhtml` | 1.00 | 1.00 (0.985) | content width 91% | **Yes.** The same hero with a three-part search bar (care, ZIP, plan), carrier tiles, two carousels of six clinician cards with their photos, popular specialties, and now a link footer. Still differs: the household's next visits and saved clinicians (the plan's household scope); no app-download or practice-marketing bands. |
| results | `/search?specialty=pediatricians` | `results.mhtml` | 0.99 | 0.98 (0.951) | content width 84%, cells per row 77% | **Yes.** The same filter chips, list of provider rows (photo, name, rating, address, facts, a day grid of open-slot counts with More) and a map column with numbered pins. Still differs: 10 day cells and More per row, each the count of open slots on that day, where the capture shows times; and 3 rows, where the capture lists 44 (the dev seed's 3 pediatricians near 90034; see below). |
| provider | `/doctor/prv-z12637` | `provider.mhtml` | 0.51 | 0.67 (0.648) | list row height 20%, cells per row 0%, picture share 0% | **Yes.** A wide sheet over a dimmed results page, built as Zocdoc builds it: back link and mark on top, header row with photo, name, specialty, address, Share and Save, rating box with a quoted review, tabs, highlights, and the booking card (reason, plan, new or returning, location, a two-week day grid); then About (with education, affiliations, certifications and awards), the plan check, accepted insurers, visit reasons, locations with a map and reviews. The three low rows are explained below; none is visible as a difference. |
| specialties | `/specialties` | `specialties.mhtml` | 0.99 | 0.99 (0.962) | picture share 86% | **Yes.** The same hero with art on the right and a wide search bar, then an A to Z list of all 72 specialties in four columns. |
| specialty-city | `/specialties/pediatricians` | `specialty-city.mhtml` | 0.96 | 0.81 (0.788) | content starts at 37%, cells per row 58%, widest column 65%, content width 70% | **Yes.** The same "N clinicians in place" hero with carrier tiles and a plan picker, rows with a 7-day grid, the accepted carriers ("Accepts …, + N more") and a map, a pager, then places and visit reasons. The score fell because the dev seed's list is 3 rows, so the places and visit reasons start inside the measured band (below). Still differs: 7 day cells and More per row where the capture shows 12 time cells. |

## The provider pair

Both pages show a sheet over a dimmed results page, but the two were built differently, and the tool measures how a
page is built.

**What the tool counted.** The reference profile, rendered offline from the archive, is:

- a fixed, full-window (1920 × 1080) layer whose background is a picture of the results page, with its header,
  list and map. Being a picture, it has no text, no columns and no rows. The tool skips a fixed layer covering
  the window when counting pictures, and the layer has no text to count;
- a fixed scrim over it (`rgba(51, 51, 51, .4)`);
- the site's header bar, fixed at the top with opacity 0 and hidden: a sticky bar that appears on scroll, which the
  tool skips (opacity 0.05 or less);
- the sheet, in the normal flow of the page (the document scrolls, 12,727 px tall), at x 40, y 92 and 1,840 px wide.
  Its cream bar (back link and mark) is 74 px at y 92, which does not start at y 0, so it is not a top bar. Its
  two columns are 669 and 595 px wide, and the lower sections are 1,032 px wide at x 444.

Round 1's Visitwise profile used the live results page as its backdrop, fixed and inert under the scrim, and kept
the live 88 px header visible above it. So the tool measured our backdrop: the header and filter row as a 150 px
top bar, the 1,020 px results list as the widest column, its text from x 103, and its portraits and map as a 21%
picture share.

**The change.** The profile is now built like the reference: one fixed full-window layer with a still picture of a
Visitwise results page (`gui/public/backdrop-results.svg`, drawn for Visitwise: our header with an empty search bar,
filter chips, rows with portraits and mint day grids, a map with pins; data are drawn as bars, so it never shows a
clinician who is not in the seed), then the scrim, then the sheet in the page's flow. The live header and footer are
not shown while the sheet is open, as the reference hides its own; the picture holds the header. Nothing was added
to suit the tool: no hidden or empty elements. The profile also makes one App call less (no search for the
backdrop).

| Fact | Round 1 | Now (v2 dev seed) | Reference |
| --- | --- | --- | --- |
| top bar height | 150 | none | none |
| columns, widest | 2, 1020 | 2, 669 | 2, 669 |
| content starts at, width | 103, 1435 | 346, 1192 | 349, 1188 |
| list rows: width, height, cells | 1032, 203, 2 | 1032, 342, 2 | 1032, 67, 0 |
| picture share | 21% | none | 6% |

**What is left.** The list rows and the picture share.

- **List rows.** The reference's 1,032 × 67 "rows" are empty scroll targets, one invisible anchor
  (`a#about-target-element` and so on) above each lower section, with no text, so they hold 0 cells. Our rows are
  the lower sections themselves (About, the plan check, insurers, reasons, locations, reviews), 1,032 px wide like the
  reference's. Adding empty anchors to match would game the tool, so we did not.
- **Picture share.** The tool counts pictures of at least 100 px on each side in the first 2,400 px. The
  reference's office map (8 map tiles) starts at y 2,140. Ours starts at y 2,873: this profile's About lists three
  schools, an affiliation, a certification, an award and three languages, and the plan check, the insurers and the
  visit reasons come before the map. The photo is 96 × 96 px, as Zocdoc's portrait is under 100 px, so neither side counts its photo.

By eye, the two read as the same page: a dimmed results page with its header behind a wide sheet, the same blocks
in the same places.

**Specialty-city: the dev seed's short list.** The page lists the pediatricians near the household's ZIP, and on the
dev seed that is 3 of its 7 (the heading counts the seed's 7). The tool measures the first 2,400 px. On the reference
that band is all clinician rows beside the map, so its widest column is the 1,324 px list. On ours, the 3 rows end
at y 1,867 and the two-column block of places and visit reasons starts inside the band. The tool then takes the
864 px rows column as the widest, our content from x 80 (the reference's from 216) and our text edges out to the
visit-reason chips at the right (content width 1,640 against 1,150). A county-size seed fills the band with rows, as
on the v1 seed (0.96). Cells per row: 7 day cells and More against 12 time cells, as in round 1. The results page's
content width (84%) is the same effect: with 3 rows on a 1,843 px page, 8 of the page's 195 texts are the map
column's place labels and pin numbers, which the tool reads as text (the reference's labels are inside its map tiles);
without them the content width is 916, against the reference's 927.

## At 1280 and 390 px

The same five pages were measured at 1280 × 800 and 390 × 844 with the same Host and seed, by `measure.sh`'s second
step. The reference facts at these sizes were measured offline from the same archives by `measure-ref.sh`
(`reference-1280.json`, `reference-390.json`). For every page and width, `widths-ref.json` (Zocdoc) and
`widths-app.json` (Visitwise) also record how wide the page is laid out, with `page-width.js`. They give the
laid-out width, whether the page scrolls sideways, and the texts that run past the window's right edge. They also
list the texts cut off by a box that clips them, leaving out text that ends in an ellipsis and boxes that scroll.

**Laid-out width** at windows of 1920 / 1280 / 390 px (a bold figure is wider than the window):

| Pair | Zocdoc archive | Visitwise | Visitwise texts past the window or cut, at 390 |
| --- | --- | --- | --- |
| home | 1920 / 1280 / 390 | 1920 / 1280 / 390 | 0 |
| results | 1920 / **1426** / 390 | 1920 / 1280 / 390 | 0 |
| provider | 1920 / 1280 / blank | 1920 / 1280 / 390 | 0 |
| specialties | 1920 / 1280 / 390 | 1920 / 1280 / 390 | 0 |
| specialty-city | 1920 / 1280 / 390 | 1920 / 1280 / 390 | 0 |

**Closed.** Every Visitwise page is laid out at the window's width at all three sizes, with no text past the window's
edge and none cut (on the v1 code, at 390 the pages were 917 to 1,075 px wide). At 390
the header is the mark and a Menu button, the search fields stack, and the results and specialty rows are
full-width cards. The browser test "phone width (390 × 844)" checks every page with the same `page-width.js`. In the
archive, Zocdoc's own results page is 1,426 px wide at 1280. At 390, 115 texts are cut at the right edge of its
specialty-city rows, and 6 on its home page.

**The provider pair has no reference at 390.** The saved profile lays out nothing below 1,024 px: at 1,023 px the
page is blank, and at 1,024 it shows. Its style sheet hides the desktop sheet on narrow windows, and its phone page
is drawn by script, which does not run in the archive. So the pair is not compared at 390 (N/A), and
`redact-ref-shots.py` draws no 390 picture of it. Visitwise's profile at 390 is still measured for width (above), and
the browser tests check it. More generally, the archives at 390 show what Zocdoc's style sheets do with the saved
desktop page. Zocdoc's live phone pages, drawn by script, may differ.

### 1280 × 800: average 0.89 over 5 pages, pass

Rows below 90%, with Visitwise's value first and Zocdoc's second:

| Pair | Score | Rows below 90% | Difference and status |
| --- | --- | --- | --- |
| home | 1.00 | none | **Closed.** On the v1 code this pair scored 0.86: the tool took our first carousel as the card grid, because our carrier tiles were under its 150 px minimum for a card. The tiles are now 167 px wide, as Zocdoc's are, so the tool takes the six tiles on both sides (6 across, 167 × 190 px), and the page goes on to a link footer. |
| provider | 0.65 | content starts at 114 / 142, list row width 583 / 847, list row height 45 / 67, cells per row 1 / 0, picture share none / 8% | **Explained.** The lower sections now narrow to 847 px at x 217 at this width, as Zocdoc's do (on the v1 code they stayed 1,032 px wide). The tool's list rows on our side are the three schools in About (583 × 45 px each); on Zocdoc's, its empty scroll anchors, as at 1920 ([the provider pair](#the-provider-pair)). Picture share: Zocdoc's four 256 px map tiles start at y 2,161; our map is below the measured 2,400 px, and both photos are under 100 px. |
| results | 0.95 | cells per row 10 / 13, picture share 9% / 15% | **Explained.** Both maps are a 260 × 800 column on the right. Zocdoc's is drawn from 256 px tiles that extend well past that box, and the tool counts each tile's own box; ours is one picture the size of its box. Cells per row: the day grid, as at 1920. |
| specialties | 0.98 | picture share 6% / 7% | **Closed.** On the v1 code our hero and A to Z list started at x 24; they now start at x 80, as Zocdoc's do, and the list holds all 72 specialties in four columns. |
| specialty-city | 0.88 | widest column 536 / 812, content starts at 80 / 100, content width 1041 / 763, cells per row 7 / 11 | **Explained (dev seed).** As at 1920: the 3 rows end inside the measured band, so the places and visit reasons are measured beside them. The rows themselves are 805 px wide against Zocdoc's 812 (99%), with the accepted carriers and "Next available", which closes the review's specialty-row item. |

### 390 × 844: average 0.87 over 4 pages, pass

The four pairs pass, and the pages are now phone layouts on both sides: one column of stacked blocks, with
full-width cards on the results and specialty pages. The rows left are below.

| Pair | Score | Rows below 90% | Difference and status |
| --- | --- | --- | --- |
| home | 0.99 | none | **Closed.** The header is the mark and a Menu button, and the search fields stack, as on Zocdoc's. |
| results | 0.72 | top bar 300 / none, picture share none / 57% | **Explained.** In the archive Zocdoc's results page at 390 has no header at all (its phone header is drawn by script), so there is no top bar to compare with ours: the tool takes our first 300 px (mark and Menu, the stacked search and the filter chips) as one. Its 57% is its map: 119 tiles of 256 px that the archive lays out at 390 although no map is shown. Our map is hidden at 390, and our photos are 96 px, under the tool's 100 px. The cards agree (1 across, 390 px wide, 332 / 314 px tall). |
| specialties | 0.95 | content width 275 / 225 | **Open, minor.** Both pages are one column with the A to Z list; our text runs out to 275 px of the window, Zocdoc's to 225. By eye the two read as the same page. |
| specialty-city | 0.82 | card height 351 / 238, picture share none / 7% | **Explained.** Each of our cards ends with a full-width button for its next opening; Zocdoc's cards at 390 show no times and no button (only a row with no open time this week has a "Next available" button), so ours are taller. Zocdoc's 7% is its 120 px portraits (four in the measured band) and the hero's background picture; our photos are 80 px, under the tool's 100 px. |

## App calls per page

The calls and times of this version, on the dev seed, are in [`../runs/README.md`](../runs/README.md#page-load-times)
and [`../runs/page-load-seed-1.json`](../runs/page-load-seed-1.json). The figures in this section are older: they are
from the v1 seed and the GUI before its v2 pages, and show how the number of calls was brought down.

A page's time is mostly its App calls. Through the Host, a call on an earlier seed 1 took about 0.7 s: Core takes
about 0.45 s, and the Host lists the tools before every call. The Host serves one call at a time, so calls sent
together take as long as the same calls one after another (three `household.get`: 2,068 ms one after another,
2,071 ms together). On the last v1 seed 1, which is 17% larger, a call takes about 0.8 s (2,380 ms and 2,399 ms).
The GUI therefore saves time by making fewer calls:

- every page takes the App's date from `household.get` (`today`, `virtual_now`), with no extra `search` and no
  stored clock;
- the booking page takes an active hold, and whether its time can still be booked (`slot_unavailable_reason`), from
  `household.get`'s `holds`, so it reads neither `holds.get` nor the held day's `providers.availability`. Only a hold
  that is no longer active is read with `holds.get`;
- the visit page reads the practice's questions (`practices.get`) only when the visit has answers to name;
- visit portraits come from the appointment records, with no `providers.get` per visit;
- a profile opened from a search row's link, which names the office, sends its reads together.

"Before this round" and "Now" were measured on an earlier seed 1 (sha256
`f66a4fcacb8458240ac20eaa29c2ab212e5c647e0f4d1eda132988bc6ea63b26`), so this round's change is compared on one seed.
"Now, current seed" is the same GUI on the last v1 seed 1 (sha256 `c9a0391f…`): every page makes the same calls and
takes 13 to 16% longer. All are direct visits in a tab that has already loaded the catalog: the median of 3, in
Chromium at 1600 × 1000, from navigation to `body[data-ready="true"]` (which, on a page with a map, also waits for
the map's first fit):

| Page | Round 1: calls, time | Before this round | Now | Now, current seed | Calls now |
| --- | --- | --- | --- | --- | --- |
| `/` | 4, 3.8 s | 4, 3.10 s | 4, 3.09 s | 4, 3.58 s | household.get, search, search, appointments.list |
| `/search?specialty=pediatrics&zip=90034` | 2, 2.3 s | 2, 1.74 s | 2, 1.74 s | 2, 2.02 s | household.get, search |
| `/doctor/prv-0011` | 5, 4.5 s | 4, 3.10 s | 4, 3.10 s | 4, 3.59 s | household.get, providers.get, reviews.list, providers.availability |
| `/doctor/prv-0011?loc=…` (a search row's link: `loc-0011` on that seed, `loc-0030` now) | | | 4, 3.11 s | 4, 3.60 s | household.get, then providers.get, providers.availability and reviews.list together |
| `/specialties` | 1, 1.3 s | 1, 0.98 s | 1, 1.00 s | 1, 1.13 s | household.get |
| `/specialties/pediatrics` | 3, 2.8 s | 3, 2.44 s | 3, 2.47 s | 3, 2.81 s | household.get, specialties.get, search |
| `/book/<hold>` (an active hold) | 4 | 5, 3.75 s | 3, 2.38 s | 3, 2.75 s | household.get, providers.get, practices.get |
| `/appointments` | 3, 2.8 s | 2, 1.70 s | 2, 1.83 s | 2, 2.07 s | household.get, appointments.list |
| `/appointments/appt-0073` (3 answers) | 4, 3.8 s | 4, 3.07 s | 4, 3.09 s | 4, 3.55 s | household.get, appointments.get, notices.list, practices.get |
| `/no-such-page` | 0 | 1, 0.98 s | 1, 0.98 s | 1, 1.13 s | household.get, so the header shows the account holder and the clock |

On the booking form, choosing a reason or a way to pay draws the form again from the reads it holds: 0 calls and
about 0.1 s, where each choice used to read the page again (5 calls, about 3.7 s). An answer updates the count of
answers and the Book button at once, with no call. Choosing the patient, Reload and Book go to the App, and Book is
checked there. A hold that can no longer be booked adds one wide `providers.availability` for the alternatives. In
round 1, a tab that had not yet stored the App's date added one `search` to any page that needed today, and the
visit list added one `providers.get` for each clinician who was not saved; both calls are gone. The browser tests
record the calls per route in `evidence/runs/page-load-<seed>.json`. What is left (about 0.7 to 0.8 s for each call) is
the Host's cost per call, not the App's.

## Reference pictures

**These are Zocdoc's pages, shown only to compare layout.** Screenshots of zocdoc.com, © Zocdoc, Inc. Redacted and
included only as review evidence for the layout comparison; not licensed for reuse; removed on request.

`shots-ref/` holds 14 redacted pictures of the five saved pages, each one the whole page: `<pair>.jpg` at 1920 px
wide, and `<pair>-1280.jpg` and `<pair>-390.jpg`. There is no `provider-390.jpg`, because that page is blank below
1,024 px ([above](#at-1280-and-390-px)). They are the only pictures of Zocdoc's pages in the package, and the report
page shows the 1920 ones. The MHTML archives themselves stay off the repository. They are available to reviewers on
request.

| Pair | 1920 | 1280 | 390 |
| --- | --- | --- | --- |
| home | 1920 × 6,647 | 1280 × 6,283 | 390 × 8,273 |
| results | 1920 × 6,236 | 1426 × 6,212 | 390 × 8,167 |
| provider | 1920 × 12,727 | 1280 × 12,878 | none (blank) |
| specialties | 1920 × 1,827 | 1280 × 1,815 | 390 × 3,943 |
| specialty-city | 1920 × 17,373 | 1280 × 19,135 | 390 × 29,442 |

| Pair | Archive | Source URL | Saved (PST) |
| --- | --- | --- | --- |
| home | `home.mhtml` | `https://www.zocdoc.com/?dd_referrer=` | 2026-12-18 01:24:15 |
| specialties | `specialties.mhtml` | `https://www.zocdoc.com/specialty` | 2026-12-18 01:24:37 |
| specialty-city | `specialty-city.mhtml` | `https://www.zocdoc.com/pediatricians/los-angeles-13122pm` | 2026-12-18 01:25:05 |
| results | `results.mhtml` | `https://www.zocdoc.com/search?dr_specialty=100&reason_visit=136&address=Los%20Angeles%2C%20CA%2090034&insurance_carrier=300&insurance_plan=29906&searchType=specialty&latitude=34.0324632&longitude=-118.395863&locationType=placemark&borough=&city=Los%20Angeles&postalCode=90034&state=CA&searchOriginator=SearchBar&component=SearchButton&filters=%7B%7D` | 2026-12-18 01:25:35 |
| provider | `provider.mhtml` | `https://www.zocdoc.com/doctor/<clinician-slug>` (the clinician's name is withheld) | 2026-12-18 01:52:29 |

The results page is a submitted search, and the one search submitted on Zocdoc for these captures. To reach it,
the agent entered a pediatrician, a pediatric consultation, ZIP 90034 and the Aetna PPO plan (a sample plan, not
anyone's coverage) in Zocdoc's search bar and pressed its search button, as the URL's
`searchOriginator=SearchBar&component=SearchButton` records. The URL is kept whole. Its query is only that search,
with Zocdoc's map point for the ZIP (`locationType=placemark`); it holds no account, session or device location. The
times are from the archive headers, converted to Pacific Standard Time.

**How the pages were captured.** Each page was saved from the author's own Windows Chrome (159.0.8154.59, maximized
on a 5,120 × 1,440 desktop), signed out, with Ctrl+S as "Webpage, Single File" (MHTML), as the plan's reference
procedure allows when a bot check blocks the live page. When the home page first opened, Zocdoc ran an
automatic device check, which cleared without any input; no interactive check appeared. The specialties page was
opened from the site's footer link, and the specialty-city page is Zocdoc's public listing of Los Angeles
pediatricians. The results page came from the one search above. The provider page was saved again later from a new
signed-out private window, by pasting its URL; no search was run in that second session, and no profile tab,
review control, appointment time or booking control was clicked.

**How the pictures were made.** `redact-ref-shots.py` renders each archive in docker with `--network none`, so the
page cannot fetch anything, the same way `layout_facts.py` rendered it for the facts. It uses Chromium 141 at
1920 × 1080, 1280 × 800 and 390 × 844, with a 1,200 ms settle, and takes a picture of the whole page. The tallest,
29,442 px, renders to its bottom. Before each picture is taken, the script covers personal data and session
details with flat grey boxes, in place, the same size and position as what they cover. Flat boxes were used rather
than blur, because a blur can leave large text readable. It saves the pictures as JPEG at quality 70: 145 KB to
2.2 MB each, 10.9 MB in all.

**What is kept, what is covered, and why.** The pictures follow the evidence rules as #633 left them:
`docs/submission-evidence.md`, "Public facts and private fields", and rule 12 of the `env-real-data` skill. Keep
relevant public business details visible, and redact personal data, credentials and session details. Round 1's
pictures followed the earlier rule and covered every name, portrait, address and rating; these do not.

Kept visible: the business facts and Zocdoc's page.

- clinicians' names, credentials, specialties and portraits;
- practice names, office addresses, distances, phone numbers and maps;
- ratings, sub-ratings, review counts and the "N% of patients" figures, with each review's date and stars;
- accepted carriers and plans, carrier logos, open-slot counts, visit reasons, education, board certifications and
  bios;
- Zocdoc's chrome: the header and mark, headings, tabs, buttons, filter chips, field labels, the hero drawings and
  the footer;
- Zocdoc's generic reviewer labels, "Verified patient" and "Initials hidden";
- the search fields that repeat the search a page's URL names ("Pediatrician", "Los Angeles, CA",
  "Los Angeles, CA 90034") and the profile's default visit reason.

Covered, with the count on each picture (the same at every width):

- **Reviewers' display names**, such as a first name and an initial: 38 on the provider page and 3 on the
  specialty-city page. On the provider page they are 36 review bylines, the rating box's byline and the byline of
  one highlighted review; on the specialty-city page, its testimonials. Reviewers are private people, not
  businesses, so a display name is personal data. The rules allow a public display name only where it is relevant,
  and the layout comparison does not need one.
- **Review text and other text written by patients**: 54 items on the provider page (51 reviews, the rating box's
  quote and the long reviews' extra sections) and 34 on the specialty-city page (31 review excerpts and 3
  testimonials). Patients write about their own visits and health, so the text is personal data and not a business
  fact. It is also the writer's expression (rule 10 of `env-real-data`); whether it may be shipped as written is asked
  on the PR.
- **The home page's location field**, which Zocdoc had filled with its guess of the capturing browser's area (a ZIP
  code): a session detail.

The pages were saved signed out, so no account appears. The cookie line at the top ("Your privacy is important to
us") is Zocdoc's chrome.

The facts in `reference.json`, `reference-1280.json` and `reference-390.json` were measured from the archives, before
any boxes were drawn. The pictures are only for viewing.

**How the pictures were checked.** All three checks passed:

1. Counts. After the boxes are drawn, the script counts how many of each covered kind can still be read on the
   page: 0 for every kind on all 14 pictures. A second pass, 400 ms later, found nothing drawn late.
2. Against the page. For each picture, the script also lists every text and field value still visible after the
   boxes, in a folder outside the repository (14 lists of 113 to 1,662 lines). No line has the form of a reviewer's
   display name (a capitalized name and an initial), and none starts with a quotation mark. The only field values
   are the searches named in the URLs, the profile's default visit reason and the home search's two mode buttons.
3. By eye. Each picture was viewed whole, then zoomed in on the provider page's rating box and reviews, the
   specialty-city testimonials and review excerpts, and the home search bar. Every box covers its text.

`tools/leak-check.cjs`, which looks for the CMS clinician names and addresses, is not run on these pictures any
more. Those names and addresses are now kept on purpose.

**Visitwise's own pictures follow the same rule.** On v2, the clinicians, photos and practices are real listings, so
`app-shots.py` covers in `shots-app-full/` exactly what the reference pictures cover: reviewers' display names and
review texts. Before each picture it draws the same flat grey boxes over the review list's texts and bylines and the
rating box's quote and byline. It keeps the review dates and stars, and a generic label ("Initials hidden"). On the
profile it covered 6 names and 6 texts at each width, and on the other pages nothing. Its checks after the boxes
found 0 still readable at every page and width: by the profile's own parts, and without them, any longer text inside
a review, any quoted text and any name written as a first name and an initial. `widths-app.json` records both counts
per page and width, and the script fails if anything is left. The tool's own pictures (`shots-app/`, the first
2,400 px) have no boxes, so `measure.sh` deletes them once the report is built, and `candidate.json`'s `shot` keys
name the redacted whole pages instead.

`reference.json` has no page titles, text or names: only measurements, the `file:///refs/<pair>.mhtml` address it
was measured from, and the `shot` path of each redacted picture. `reference-1280.json`, `reference-390.json` and
`widths-ref.json` hold measurements only.

## Wording audit

`wording-audit.py` checks that Visitwise does not repeat Zocdoc's page text: no run of 4 or more words shared with
the saved pages (rule 1), and none of Zocdoc's distinctive names and labels (rule 2). **Dates and times are not
wording** (the lead's rule of 12-21): before words are compared, each date or time expression becomes one
placeholder word on both sides, the archives and ours. That covers weekday and month names and abbreviations with
the day numbers and years next to them, years, numeric dates, clock times with AM or PM, and relative dates such as
"More than 1 year ago". So a notice's "visit on Tue, Dec 29" no longer matches Zocdoc's "Next available on Tue,
Dec 29": the two share only "on" and a date. A bare abbreviation such as "Sat", and "May", counts only next to a
number or another date word. Letters that run straight into digits are read as two words, because the dump joins
texts that the page separates by style (a distance and a street: "2.9 mi50 N La Cienega Blvd"). It checks the GUI's string
literals and, with `rendered-text.py`'s dump, the text the pages render. **What it checks** (the lead's rule of
12-21): the App's own strings and the free text Visitwise writes or rewrites, that is review texts, About summaries,
notices and intake questions. **What it does not check:** the public facts that the data rules
require to be copied as published. The exemption is by seed field, not by string. Given the seed as a fourth
argument, the audit reads the values of these fields, and cuts each value out of a rendered line before the two
rules are applied:

- clinicians (`providers`): `display_name`, `first_name`, `middle_name`, `last_name`, `suffix`, `credential`,
  `credentials`, `specialty_label`, `education`, `hospital_affiliations`, `board_certifications`, `awards`,
  `highlights` (the listing's badge titles, stored as displayed);
- practices: `name`, `phone`; offices (`locations`): `name`, `street`, `suite`, `city`, `zip`, `phone`;
- carriers: `name`; plans: `name`, `type`;
- reviews: `author_label` (a first name and an initial, or "Initials hidden") and `date_label` ("More than 1 year ago"), and
  `submitted_at` as the GUI prints it beside them ("September 29, 2026");
- the App's catalogs beside the seeds: `data/specialties.json` (`label`, `plural`, `aliases`) and
  `data/visit-reasons.json` (`label`).

Values are compared word by word, like rule 1. A one-word value is matched only with its case ("DO" the credential,
not the word "do"), and a one-letter middle initial is left out. Every other field stays checked, including the
review texts, bios and notices; the GUI's literals are never exempt. The report counts
the values cut out, by field. On GUI's v2 sample (1,053 rendered lines of the dev seed), the rendered check first
went from 103 failing lines to 8, all in checked fields (six review texts, a bio and a notice), and SEED reworded
them. The full v2 dump in `wording-audit.txt` (220 pages of the dev seed with sha256 70373e9e…, 365,095 bytes, and
2,848 distinct lines) is clean on both rules. It cut out 3,358 public-fact matches in 2,076 lines, from 758 distinct
values, and set aside 129 address tails. Three of Zocdoc's names, "Excellent wait time", "Highly recommended" and
"Patients often return", appear only inside a clinician's `highlights` and are let through there (one distinct line each).

## Files

- `reference.json`: the facts of the five reference pages at 1920 × 1080 (facts version 9). It holds measurements
  only: no text or title of the archives. Its `shot` keys name the redacted pictures in `shots-ref/`.
- `reference-1280.json`, `reference-390.json`: the same facts at 1280 × 800 (five pages) and 390 × 844 (four pages;
  the provider page is blank), drawn by `measure-ref.sh`. Measurements only, with no `shot` keys.
- `widths-ref.json`: how wide each reference page is laid out at each width, and whether it is blank (`page-width.js`),
  written by `redact-ref-shots.py`.
- `shots-ref/`: the 14 redacted Zocdoc pictures (above), whole pages, drawn by `redact-ref-shots.py`.
- `candidate.json`, `candidate-1280.json`, `candidate-390.json`: the facts of the Visitwise pages from the last run
  (the v2 dev seed) at each width. The `shot` keys of `candidate.json` name the redacted whole pages in
  `shots-app-full/`.
- `shots-app-full/`: the Visitwise pages whole, at the three widths (`<pair>.jpg`, `<pair>-1280.jpg`,
  `<pair>-390.jpg`, including the profile at 390), with reviewers' names and review texts covered, drawn by
  `app-shots.py`.
- `widths-app.json`: how wide each Visitwise page is laid out at each width, with up to 8 sample texts that run past
  the window or are cut (a covered text is written as "(covered)"), and the counts of what was covered and of what is
  still readable.
- `layout-compare.txt`, `layout-compare-1280.txt`, `layout-compare-390.txt`: the comparisons, with every fact row
  per pair.
- `report/index.html`: the side-by-side report page at 1920. It shows `shots-ref/<pair>.jpg` and
  `shots-app-full/<pair>.jpg` by relative links, so each picture is in the checkout once. `layout_report.py` always
  copies the pictures into `report/shots/`. `measure.sh` then points the page at the originals and deletes the
  copies. Last, it points the Visitwise side at the whole pages.
- `measure.sh`: measures a running Host at the three widths. It rewrites the `candidate*.json` files,
  `shots-app-full/`, `widths-app.json`, the `layout-compare*.txt` files and `report/index.html`, and deletes the
  tool's unredacted `shots-app/` pictures.
- `measure-ref.sh`: measures the archives at 1280 and 390, offline, into `reference-1280.json` and
  `reference-390.json`.
- `redact-ref-shots.py`: draws `shots-ref/` and `widths-ref.json` from the archives, offline.
- `app-shots.py`: draws `shots-app-full/` and `widths-app.json` from a running Host, covering reviewers' names and
  review texts.
- `page-width.js`: the width check that `redact-ref-shots.py` and `app-shots.py` run in the page.
- `wording-audit.py`, `rendered-text.py`, `wording-audit.txt`: the wording check (see [Wording audit](#wording-audit)
  and [`../../gui/README.md`](../../gui/README.md#wording)).

The browser tests find their records by query, so they run on any seed. The sweep of every control on every page,
with accessibility checks, is `tests/browser/support/sweep.cjs`. The taken-slot, hold-expired, booking-error,
navigation and unknown-id sequences are in `tests/browser/gui.test.cjs`.

## Rerunning

From the repository root, with the Host running (it prints the access link):

```sh
node runtime/web/server.cjs --app visitwise --registry visitwise.registry.json --run vw-gui \
  --state-dir /tmp/visitwise-gui-run/state --profile sandbox --port 8820
apps/visitwise/evidence/layout/measure.sh 'http://127.0.0.1:8820/#access=…' [PROVIDER_ID] [SPECIALTY_ID]
```

For seed 1, start the Host with `node apps/visitwise/gui/serve.cjs --port 8821` (it loads seed 1 through the Infra
MCP and prints the access link). The defaults are this measurement's, `prv-z12637 pediatricians`, on the v2 dev seed.

`measure.sh` runs `layout_facts.py`, `layout_compare.py` and `app-shots.py` in
`mcr.microsoft.com/playwright/python:v1.56.0-noble`
with `--network host`, which only lets the container reach the Host on 127.0.0.1; nothing is published.
`PLAYWRIGHT_DEPS` (default `/tmp/pwdeps`) is a folder holding the `playwright` Python package. The reference facts
were measured offline from the archives with `--network none`; the archives themselves are not in the repository.

With the archives in a folder ARCHIVES, the reference pictures are drawn again with the command at the top of
`redact-ref-shots.py`. It runs docker with `--network none` and writes `shots-ref/` and `widths-ref.json`. For the
check, it also writes a residual list per page and width to a folder outside the repository. The same archives give
byte-identical pictures. `measure-ref.sh ARCHIVES` measures the archives again at 1280 and 390, also with
`--network none`.
