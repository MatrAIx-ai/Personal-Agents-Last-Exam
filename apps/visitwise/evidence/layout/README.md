# Visitwise layout comparison and GUI checks

Five Visitwise pages were measured against five saved Zocdoc pages with the `gui-layout-compare` skill
(`skills/env/skills/gui-layout-compare`). The result on seed 1 is **average 0.93 over 5 pages, pass mark 0.50:
pass** (round 1: 0.89). The provider pair went from 0.51 to 0.74 after the profile's backdrop was rebuilt the way
the reference builds its own (below).

The measurements were taken on the final `seeds/seed-1.json` (sha256
`f66a4fcacb8458240ac20eaa29c2ab212e5c647e0f4d1eda132988bc6ea63b26`, 1,363,091 bytes), loaded with the TESTS helper
`tests/browser/support/host.cjs --seed seed-1` on fresh state, in Chromium at 1920 × 1080. The profile measured is
`prv-0011`; the results and specialty pages are for pediatrics near the household's ZIP, 90034. Each page is in its
natural state: nothing was typed or filtered to stage a comparison. DATA rebuilt seed 1 between round 1 and now (for
example, the ENT label became "ENT specialist"), so `prv-0011` is a different clinician now: a family doctor in
round 1, a pediatrician now. Neither profile is a special case. The final seed only renumbered the reviews, so the
scores and pictures are the same as on the seed before it; the provider picture differs by a few bytes.

The pass rule of the approving review is by eye: set beside Zocdoc's, each page reads as the same page at a glance,
with Visitwise's own brand, words, pictures and data. The last column gives that verdict and the differences that
remain, with their reasons. The side-by-side report, [`report/index.html`](report/index.html), shows each pair with
both pictures and every fact row. Its Zocdoc pictures are the redacted ones in `shots-ref/` (see [Reference
pictures](#reference-pictures)).

| Pair | Visitwise page | Reference archive | Round 1 | Now (similarity) | Worst rows now | Reads as the same page |
| --- | --- | --- | --- | --- | --- | --- |
| home | `/` | `home.mhtml` | 1.00 | 1.00 (0.998) | none below 99% | **Yes.** The same hero with a three-part search bar (care, ZIP, plan), carrier tiles, two carousels of six clinician cards, popular specialties. Still differs: the household's next visits and saved clinicians (the plan's household scope); no app-download or practice-marketing bands. |
| results | `/search?specialty=pediatrics` | `results.mhtml` | 0.99 | 0.99 (0.957) | picture share 79%, cells per row 85% | **Yes.** The same filter chips, list of provider rows (portrait, name, rating, address, facts, a day grid of open-slot counts with More) and a map column with numbered pins. Pins at one address now fan out side by side in list order (five pediatricians share one West Hollywood address on seed 1). Still differs: 13 day cells and More per row, each the count of open slots on that day, where the capture shows times. |
| provider | `/doctor/prv-0011` | `provider.mhtml` | 0.51 | 0.74 (0.718) | cells per row 0%, list row height 33%, picture share 46% | **Yes.** A wide sheet over a dimmed results page, built as Zocdoc builds it: back link and mark on top, header row with portrait, name, specialty, address, Share and Save, rating box with a quoted review, tabs, highlights, and the booking card (reason, plan, new or returning, location, a two-week day grid); then About, the plan check, accepted plans in two columns of carrier marks, visit reasons, locations with a map and reviews. The three low rows are explained below; none is visible as a difference. |
| specialties | `/specialties` | `specialties.mhtml` | 0.99 | 0.99 (0.963) | picture share 89%, content width 96% | **Yes.** The same hero with art on the right and a wide search bar, then an A to Z list of specialties. |
| specialty-city | `/specialties/pediatrics` | `specialty-city.mhtml` | 0.96 | 0.94 (0.912) | cells per row 58%, content width 78% | **Yes.** The same "N clinicians in place" hero with carrier tiles and a plan picker, rows with a 7-day grid and a map, a pager, then places and visit reasons. Still differs: 7 day cells and More per row where the capture shows 12 time cells. The lower content width is the map (below). |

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

| Fact | Round 1 | Now | Reference |
| --- | --- | --- | --- |
| top bar height | 150 | none | none |
| columns, widest | 2, 1020 | 2, 669 | 2, 669 |
| content starts at, width | 103, 1435 | 346, 1146 | 349, 1188 |
| list rows: width, height, cells | 1032, 203, 2 | 1032, 203, 2 | 1032, 67, 0 |
| picture share | 21% | 1% | 6% |

**What is left.** The list rows and the picture share.

- **List rows.** The reference's 1,032 × 67 "rows" are empty scroll targets, one invisible anchor
  (`a#about-target-element` and so on) above each lower section, with no text, so they hold 0 cells. Our rows are
  the lower sections themselves (About, the plan check, plans, reasons, locations, reviews), 1,032 px wide like the
  reference's. Adding empty anchors to match would game the tool, so we did not.
- **Picture share.** The tool counts pictures in the first 2,400 px. The reference's office map (8 map tiles) starts
  at y 2,140. Ours starts at about y 2,350, because this clinician has 7 plans and 19 visit reasons above it, so
  little of the map falls inside the measured band.

By eye, the two read as the same page: a dimmed results page with its header behind a wide sheet, the same blocks
in the same places.

**Specialty-city content width.** The map's first view now takes the map box's shape. Before, the map's `slice`
fitting cropped the sides of a wide set of pins, so pins near the left and right edges were cut off (on seed 1, the
five pediatricians who share one West Hollywood address sat at the edge). The full view draws a few more place
labels near the map's right edge. The tool counts that SVG label text as page text, which moved the 95th
percentile of text edges right (content width 1,160 → 1,475). The reference's map labels sit inside tile pictures,
which the tool does not read. Nothing visible changed except that every pin is now on the map.

## App calls per page

Since BACKEND's round-2 reads landed (`household.get` with `today`, `virtual_now` and `holds`; `visitwise.holds.get`;
`gender` and `avatar_seed` on the provider in `appointments.*`), the GUI takes the App's date from `household.get`
with no extra `search` and no stored clock. It reads `/book/<hold>` through `holds.get`, so ownership and the
expired, released and booked states are no longer inferred from the slot. It also draws visit portraits from
the appointment records, with no `providers.get` per visit. Counts on the final seed 1 (re-measured in round 4), as
a direct visit in a tab that has already loaded the catalogue. Times are from page load to `body[data-ready]`, with
Core at about 0.5 to 0.9 s a call:

| Page | Round 1: calls, time | Now: calls, time | Calls now |
| --- | --- | --- | --- |
| `/` | 4, 3.8 s | 4, 3.3 s | household.get, search, search, appointments.list |
| `/search?specialty=pediatrics` | 2, 2.3 s | 2, 1.8 s | household.get, search |
| `/doctor/prv-0011` | 5, 4.5 s | 4, 3.3 s | household.get, providers.get, providers.availability, reviews.list |
| `/specialties` | 1, 1.3 s | 1, 1.3 s | household.get |
| `/specialties/pediatrics` | 3, 2.8 s | 3, 2.8 s | household.get, specialties.get, search |
| `/appointments` | 3, 2.8 s | 2, 2.3 s | household.get, appointments.list |
| `/appointments/appt-0073` | 4, 3.8 s | 4, 3.3 s | household.get, appointments.get, notices.list, practices.get |
| `/book/<hold>` | 4 (from the code; +1 `appointments.list` when the slot read booked) | 5, 4.3 s | household.get, holds.get, providers.get, providers.availability, practices.get |
| `/no-such-page` | 0 | 1, 1.3 s | household.get (since round 4, so the header shows the account holder and the clock) |

In round 1, a tab that had not yet stored the App's date added one `search` to any page that needed today. That call
is gone. Round 1's visit list also added one `providers.get` for each clinician who was not saved. The booking page
makes one call more than before (`holds.get`), the price of reading the hold's real status. A taken or lost time
adds one wide `providers.availability` for the alternatives, as before. TESTS's navigation test records the same
counts per route in `evidence/runs/page-load-<seed>.json`.

## Reference pictures

**These are Zocdoc's pages, shown only to compare layout; we will remove them on request.** The five pictures in
`shots-ref/` are redacted renderings of the saved pages. The MHTML archives themselves stay off the repository. They
are available to reviewers on request.

| Pair | Archive | Source URL | Saved (PST) |
| --- | --- | --- | --- |
| home | `home.mhtml` | `https://www.zocdoc.com/?dd_referrer=` | 2026-12-18 01:24:15 |
| specialties | `specialties.mhtml` | `https://www.zocdoc.com/specialty` | 2026-12-18 01:24:37 |
| specialty-city | `specialty-city.mhtml` | `https://www.zocdoc.com/pediatricians/los-angeles-13122pm` | 2026-12-18 01:25:05 |
| results | `results.mhtml` | `https://www.zocdoc.com/search?dr_specialty=100&reason_visit=136&address=Los%20Angeles%2C%20CA%2090034&insurance_carrier=300&insurance_plan=29906&searchType=specialty&latitude=34.0324632&longitude=-118.395863&locationType=placemark&borough=&city=Los%20Angeles&postalCode=90034&state=CA&searchOriginator=SearchBar&component=SearchButton&filters=%7B%7D` | 2026-12-18 01:25:35 |
| provider | `provider.mhtml` | `https://www.zocdoc.com/doctor/<clinician-slug>` (the clinician's name is withheld) | 2026-12-18 01:52:29 |

The results URL is kept whole. Its query is only the search itself: a pediatrician for a pediatric consultation near
ZIP 90034, with Zocdoc's map point for that ZIP (`locationType=placemark`), and the Aetna PPO plan. It holds no
account, session or device location. The times are from the archive headers, converted to Pacific Standard Time.

**How the pages were captured.** At the author's request, Codex (an AI agent) operated the author's own Windows
Chrome (159.0.8154.59, maximized on a 5,120 × 1,440 desktop), signed out. It saved each page with Ctrl+S as
"Webpage, Single File" (MHTML). This differs from the plan's capture procedure (G14), in which the author opens and
saves the pages by hand: here an agent drove the author's browser. The provider page was saved again later from a
signed-out private window (Chrome's incognito mode), by pasting its URL. No search was run in that session.

**How the pictures were made.** `redact-ref-shots.py` renders each archive in docker with `--network none`, so the
page cannot fetch anything, the same way `layout_facts.py` rendered it for the facts. That means Chromium at 1920 ×
1080, a 1,200 ms settle and the first 2,400 px of the full page. Before the picture is taken, the script covers the
page's Content with flat grey boxes, in place. It keeps the boxes the size and position of what they cover. It saves
the pictures as JPEG at quality 80 (168 KB to 245 KB each). Flat boxes were used rather than blur, because a blur can
leave large text readable.

**What is covered, and why.** The pictures are covered for two reasons:

- Zocdoc's Terms of Use §12 does not allow copying or republishing its Content;
- the clinicians shown are real people, so their privacy is protected.

Covered on every page:

- the names of providers and clinicians, including the name in "About Dr. …";
- every portrait and photo;
- review text, and reviewers' names and dates;
- every rating number and star row, review counts, and the "N% of patients" figures;
- the availability count in each day cell;
- Zocdoc's own counts: the in-network results count, the clinician counts of the specialty-city hero and heading,
  the insurance plan counts, the "See all" counts on the carrier tiles and carousels, the extra carriers of each row,
  and the profile's extra locations and visit reasons. Only the number is covered; the words around it stay;
- practice and office names, street addresses, city lines and distances;
- phone numbers (none fell inside the pictures);
- the education and bio text, and areas of expertise;
- every insurance carrier logo, and the specialty tiles' pictures;
- each map (Google tiles, pins and controls), as one box;
- the profile's backdrop picture, flattened to a plain tone under its scrim;
- the home page's location field, which Zocdoc had filled with its guess of the capturing browser's area.

Kept readable is Zocdoc's own page chrome, which is what the pictures are for:

- the header and mark, headings, tabs, buttons, filter chips and field labels;
- section labels, the visit-reason lists, carrier names written as text, and the date rows of the grids;
- the specialty pages' hero drawing, and the footer;
- the search fields on the results page, which repeat the search the URL names.

The facts in `reference.json` were measured from the archives before any boxes were drawn. The pictures are only for
viewing.

**How the pictures were checked.** All three checks passed:

1. By eye. I looked at each of the five pictures whole, then zoomed in 1.2 to 1.6 times on the text-heavy areas: the
   profile header, rating box and booking card; the About, plan and office blocks; the result rows; the home
   clinician cards and search bar; the specialty-city rows; and the specialties footer. No real clinician's name,
   face, address, review or rating can be read in any of them.
2. Against the page. For each picture, the script also lists every text, field value and picture still visible inside
   the shot after the boxes, in a folder outside the repository. I read all five lists in full. They hold only
   Zocdoc's chrome and generic labels. The only pictures left are Zocdoc's mark, UI icons of 24 px or less and two
   1 px tracking pixels.
3. With DATA's `tools/leak-check.cjs`. It looks for the CMS clinician names, IDs, practice names, street addresses
   and phone numbers of Los Angeles County. On those five lists it found 0 hits. As a control, on the same pages'
   visible text without the boxes it found 25 hits (13 addresses, 6 full names, 6 rare surnames).

`reference.json` has no page titles, text or names: only measurements, the `file:///refs/<pair>.mhtml` address it
was measured from, and the `shot` path of each redacted picture.

## Files

- `reference.json`: the facts of the five reference pages (facts version 9). It holds measurements only: no text or
  title of the archives. Its `shot` keys name the redacted pictures in `shots-ref/`.
- `shots-ref/`: the five redacted Zocdoc pictures (above), drawn by `redact-ref-shots.py`.
- `candidate.json`: the facts of the five Visitwise pages from the last run (seed 1). Its `shot` keys name the
  pictures in `shots-app/`.
- `shots-app/`: the Visitwise pictures of the last run, as `layout_facts.py` took them (the first 2,400 px at
  1,920 px wide).
- `layout-compare.txt`: the comparison, with every fact row per pair.
- `report/index.html`: the side-by-side report page. It shows the pictures in `shots-ref/` and `shots-app/` by
  relative links (`../shots-ref/<pair>.jpg`, `../shots-app/<file>`), so each picture is in the checkout once.
  `layout_report.py` always copies the pictures into `report/shots/`; `measure.sh` then points the page at the
  originals, matched byte for byte, and deletes the copies.
- `measure.sh`: measures a running Host. It rewrites `candidate.json`, `shots-app/` (dropping pictures that
  `candidate.json` no longer names), `layout-compare.txt` and `report/index.html`.
- `redact-ref-shots.py`: draws `shots-ref/` from the archives, offline.
- `wording-audit.py`, `rendered-text.py`, `wording-audit.txt`: the wording check (see [`../../gui/README.md`](../../gui/README.md#wording)).

The phase-B control scripts that used to sit in `controls/` were written for fixture ids. They have been removed:
TESTS's suite now covers them by querying for its records, so it runs on any seed. The sweep of every control on
every page, with accessibility checks, is `tests/browser/support/sweep.cjs`. The taken-slot, hold-expired,
booking-error, navigation and unknown-id sequences are in `tests/browser/gui.test.cjs`.

## Rerunning

From the repository root, with the Host running (it prints the access link):

```sh
node runtime/web/server.cjs --app visitwise --registry visitwise.registry.json --run vw-gui \
  --state-dir /tmp/visitwise-gui-run/state --profile sandbox --port 8820
apps/visitwise/evidence/layout/measure.sh 'http://127.0.0.1:8820/#access=…' [PROVIDER_ID] [SPECIALTY_ID]
```

For seed 1, start the Host with `node apps/visitwise/tests/browser/support/host.cjs --seed seed-1 --port 8821` and
pass `prv-0011 pediatrics`.

`measure.sh` runs `layout_facts.py` and `layout_compare.py` in `mcr.microsoft.com/playwright/python:v1.56.0-noble`
with `--network host`, which only lets the container reach the Host on 127.0.0.1; nothing is published.
`PLAYWRIGHT_DEPS` (default `/tmp/pwdeps`) is a folder holding the `playwright` Python package. The reference facts
were measured offline from the archives with `--network none`; the archives themselves are not in the repository.

With the archives in a folder ARCHIVES, the reference pictures are drawn again with the command at the top of
`redact-ref-shots.py`: docker with `--network none`, writing `shots-ref/` and, for the check, a residual list per
page to a folder outside the repository. The same archives give byte-identical pictures.
