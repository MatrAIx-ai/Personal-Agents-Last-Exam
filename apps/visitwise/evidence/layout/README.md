# Visitwise layout comparison and GUI checks

Five Visitwise pages were measured against five saved Zocdoc pages with the `gui-layout-compare` skill
(`skills/env/skills/gui-layout-compare`). The result on seed 1 is **average 0.94 over 5 pages, pass mark 0.50:
pass** (round 1: 0.89; 0.93 on an earlier seed 1, before the map hid its stray labels). The provider pair went
from 0.51 to 0.76 after the profile's backdrop was rebuilt the way the reference builds its own (below).

The measurements were taken on `seeds/seed-1.json` (sha256
`c9a0391fd04d679ec99e8efe6b3ce8f073ecbb8cc57fae4c5d51912f97b00e15`, 1,590,912 bytes), loaded through the Infra MCP on
fresh state with `node apps/visitwise/gui/serve.cjs`, in Chromium at 1920 × 1080. The profile measured is
`prv-0011`; the results and specialty pages are for pediatrics near the household's ZIP, 90034. Each page is in its
natural state: nothing was typed or filtered to stage a comparison. Seed 1 has been rebuilt several times since round
1: one rebuild changed most clinicians under the same ids, a later one renumbered the locations, and the last one
renamed invented practices that read like real institutions. `prv-0011` was a family doctor in round 1; it is a
pediatrician now, with two offices. Neither profile is a special case.

The pass rule set for this comparison is by eye: set beside Zocdoc's, each page reads as the same page at a glance,
with Visitwise's own brand, words, pictures and data. The last column gives that verdict and the differences that
remain, with their reasons. The side-by-side report, [`report/index.html`](report/index.html), shows each pair with
both pictures and every fact row. Its Zocdoc pictures are the redacted ones in `shots-ref/` (see [Reference
pictures](#reference-pictures)).

| Pair | Visitwise page | Reference archive | Round 1 | Now (similarity) | Worst rows now | Reads as the same page |
| --- | --- | --- | --- | --- | --- | --- |
| home | `/` | `home.mhtml` | 1.00 | 1.00 (0.999) | none below 99% | **Yes.** The same hero with a three-part search bar (care, ZIP, plan), carrier tiles, two carousels of six clinician cards, popular specialties. Still differs: the household's next visits and saved clinicians (the plan's household scope); no app-download or practice-marketing bands. |
| results | `/search?specialty=pediatrics` | `results.mhtml` | 0.99 | 0.99 (0.956) | picture share 79%, cells per row 85% | **Yes.** The same filter chips, list of provider rows (portrait, name, rating, address, facts, a day grid of open-slot counts with More) and a map column with numbered pins. Pins that would overlap (one address, or nearby addresses on a narrow map) stand side by side with a stem to each address. Still differs: 13 day cells and More per row, each the count of open slots on that day, where the capture shows times. |
| provider | `/doctor/prv-0011` | `provider.mhtml` | 0.51 | 0.76 (0.736) | cells per row 0%, list row height 33%, picture share 60% | **Yes.** A wide sheet over a dimmed results page, built as Zocdoc builds it: back link and mark on top, header row with portrait, name, specialty, address, Share and Save, rating box with a quoted review, tabs, highlights, and the booking card (reason, plan, new or returning, location, a two-week day grid); then About, the plan check, accepted plans in two columns of carrier marks, visit reasons, locations with a map and reviews. The three low rows are explained below; none is visible as a difference. |
| specialties | `/specialties` | `specialties.mhtml` | 0.99 | 0.99 (0.961) | picture share 89%, content width 95% | **Yes.** The same hero with art on the right and a wide search bar, then an A to Z list of specialties. |
| specialty-city | `/specialties/pediatrics` | `specialty-city.mhtml` | 0.96 | 0.96 (0.929) | cells per row 58%, picture share 89%, content width 93% | **Yes.** The same "N clinicians in place" hero with carrier tiles and a plan picker, rows with a 7-day grid and a map, a pager, then places and visit reasons. Still differs: 7 day cells and More per row where the capture shows 12 time cells. |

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
| picture share | 21% | 2% | 6% |

**What is left.** The list rows and the picture share.

- **List rows.** The reference's 1,032 × 67 "rows" are empty scroll targets, one invisible anchor
  (`a#about-target-element` and so on) above each lower section, with no text, so they hold 0 cells. Our rows are
  the lower sections themselves (About, the plan check, plans, reasons, locations, reviews), 1,032 px wide like the
  reference's. Adding empty anchors to match would game the tool, so we did not.
- **Picture share.** The tool counts pictures in the first 2,400 px. The reference's office map (8 map tiles) starts
  at y 2,140. Ours starts at y 2,277, below this clinician's 4 plans and 19 visit reasons, so less of the map falls
  inside the measured band.

By eye, the two read as the same page: a dimmed results page with its header behind a wide sheet, the same blocks
in the same places.

**Specialty-city content width.** The map's first view is fitted to its pins in the map box's own shape, so pins
near the left and right edges are no longer cut off. On an earlier seed, that wider view drew a few more place
labels near the map's right edge, and the tool counts SVG label text as page text: the 95th percentile of text edges
moved right (content width 1,475 against the reference's 1,150, 78%). The map now leaves out a label that would run
off the map or cover a pin, a control or another label, and the content width was 1,160 (99%) on that seed. On the
current seed it is 1,236 (93%). The tool also reads the pins' numbers as page text, and on this seed the map's text
reaches further right; without the map's text the page's content width is 1,160 (99%). The reference's map labels sit
inside tile pictures, which the tool does not read.

## App calls per page

A page's time is mostly its App calls. Through the Host, a call on an earlier seed 1 took about 0.7 s: Core takes
about 0.45 s, and the Host lists the tools before every call. The Host serves one call at a time, so calls sent
together take as long as the same calls one after another (three `household.get`: 2,068 ms one after another,
2,071 ms together). On the current seed 1, which is 17% larger, a call takes about 0.8 s (2,380 ms and 2,399 ms).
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
"Now, current seed" is the same GUI on the current seed 1 (sha256 `c9a0391f…`): every page makes the same calls and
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

The five pictures in `shots-ref/` are redacted renderings of the saved pages. They are the only pictures of Zocdoc's
pages in the package; the report page shows these same files. The MHTML archives themselves stay off the
repository. They are available to reviewers on request.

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

**How the pages were captured.** At the author's request, Codex (an AI agent) operated the author's own Windows
Chrome (159.0.8154.59, maximized on a 5,120 × 1,440 desktop), signed out. It saved each page with Ctrl+S as
"Webpage, Single File" (MHTML). This differs from the plan's capture procedure, in which the author opens and saves
the pages by hand: here an agent drove the author's browser. When the home page first opened, Zocdoc ran an
automatic device check, which cleared without any input; no interactive check appeared. The specialties page was
opened from the site's footer link, and the specialty-city page is Zocdoc's public listing of Los Angeles
pediatricians. The results page came from the one search above. The provider page was saved again later from a new
signed-out private window, by pasting its URL; no search was run in that second session, and no profile tab,
review control, appointment time or booking control was clicked. Whether agent-driven captures and these pictures
may stay in the package is for the maintainers to decide.

**How the pictures were made.** `redact-ref-shots.py` renders each archive in docker with `--network none`, so the
page cannot fetch anything, the same way `layout_facts.py` rendered it for the facts. That means Chromium at 1920 ×
1080, a 1,200 ms settle and the first 2,400 px of the full page. Before the picture is taken, the script covers the
page's Content with flat gray boxes, in place. It keeps the boxes the size and position of what they cover. It saves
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

1. By eye. Each of the five pictures was viewed whole, then zoomed in 1.2 to 1.6 times on the text-heavy areas: the
   profile header, rating box and booking card; the About, plan and office blocks; the result rows; the home
   clinician cards and search bar; the specialty-city rows; and the specialties footer. No real clinician's name,
   face, address, review or rating can be read in any of them.
2. Against the page. For each picture, the script also lists every text, field value and picture still visible inside
   the shot after the boxes, in a folder outside the repository. I read all five lists in full. They hold only
   Zocdoc's chrome and generic labels. The only pictures left are Zocdoc's mark, UI icons of 24 px or less and two
   1 px tracking pixels.
3. With the package's `tools/leak-check.cjs`. It looks for the CMS clinician names, IDs, practice names, street addresses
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
MCP and prints the access link) and pass `prv-0011 pediatrics`.

`measure.sh` runs `layout_facts.py` and `layout_compare.py` in `mcr.microsoft.com/playwright/python:v1.56.0-noble`
with `--network host`, which only lets the container reach the Host on 127.0.0.1; nothing is published.
`PLAYWRIGHT_DEPS` (default `/tmp/pwdeps`) is a folder holding the `playwright` Python package. The reference facts
were measured offline from the archives with `--network none`; the archives themselves are not in the repository.

With the archives in a folder ARCHIVES, the reference pictures are drawn again with the command at the top of
`redact-ref-shots.py`: docker with `--network none`, writing `shots-ref/` and, for the check, a residual list per
page to a folder outside the repository. The same archives give byte-identical pictures.
