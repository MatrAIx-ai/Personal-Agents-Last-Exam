# Layout: Visitwise beside Zocdoc

Five pages of Visitwise 3.0.0 beside the five Zocdoc pages saved on 2026-12-18, at 1920 × 1080, 1280 × 800 and 390 × 844. Commit `96796a361bbc51c4b1bef850efdcb11bbf3be71c`, a clean clone, `seeds/default.json` loaded with `env.load_seed`, Chromium 141.0.7390.37 (Playwright 1.56). Nothing was typed or filtered for the pictures.

**Result of the `gui-layout-compare` skill** (pass mark 0.50): average 0.85 over five pages at 1920, 0.78 over five at 1280, 0.73 over four at 390. **By eye** each pair reads as the same page; what still differs is listed page by page below.

The side-by-side page is [`report/index.html`](report/index.html). Zocdoc's pictures are in `shots-ref/`, ours in `shots-app-full/`.

## Scores

| Pair | 1920 | 1280 | 390 |
| :--- | ---: | ---: | ---: |
| home | 0.56 | 0.33 | 0.46 |
| results | 0.94 | 0.92 | 0.72 |
| provider | 0.76 | 0.73 | no reference |
| specialties | 1.00 | 1.00 | 0.93 |
| specialty-city | 0.96 | 0.92 | 0.80 |
| home, logged out | 1.00 | 1.00 | 0.95 |

The home page is measured twice. An account opens signed in, and My Visitwise stands between the search and the carriers: the next visits, the doctors saved lately, the Well Guide and the care team. The tool then compares those rows and cards with Zocdoc's carrier tiles and scores low. Zocdoc's page was saved by somebody not signed in. Logged out, as in the last row, the same page scores 1.00, 1.00 and 0.95. Signed in, Zocdoc keeps such a dashboard on a page of its own ([what an agent saw](../README.md#5-used-by-a-person)), so there is no pair for it. The averages use our signed-in page.

Every fact below 90%, ours first, then Zocdoc's:

| Pair | Width | Facts below 90% |
| :--- | ---: | :--- |
| home | 1920 | cards across 4 / 6; card width 397 / 273; card height 320 / 190; list row width 645 / none; list row height 40 / none; cells per row 2 / none |
| home | 1280 | cards across none / 6; card width none / 167; card height none / 190; list row width 643 / none; list row height 106 / none; cells per row 3 / none |
| home | 390 | top bar height 112 / 136; cards across 1 / none; card width 358 / none; card height 162 / none |
| results | 1920 | content width 1277 / 927; cells per row 11 / 13; picture share 22% / 27% |
| results | 1280 | cells per row 11 / 13; picture share 7% / 15% |
| results | 390 | top bar height 224 / none; picture share none / 57% |
| provider | 1920 | list row height 232 / 67; cells per row 2 / 0; picture share 3% / 6% |
| provider | 1280 | list row height 232 / 67; cells per row 2 / 0; picture share 3% / 8% |
| specialties | 1920 | none |
| specialties | 1280 | none |
| specialties | 390 | top bar height 112 / 136 |
| specialty-city | 1920 | content width 1508 / 1150; cells per row 8 / 12 |
| specialty-city | 1280 | content starts at 129 / 100; content width 1018 / 763; cells per row 7 / 11 |
| specialty-city | 390 | top bar height 112 / 136; card height 324 / 238; picture share none / 7% |

Where these come from:

- **List rows of the profile.** The tool counts Zocdoc's invisible scroll anchors (67 px, no cells) as its rows; ours are the sections themselves.
- **Picture share.** The tool counts each 256 px tile of Zocdoc's map, also those outside the map's box and, at 390, those of a map that is not shown. Our map is one picture, and on a phone it shows only after a click on Map.
- **Content width** of the results and the specialty page. The place names and pin numbers of our map are text, which the tool counts; Zocdoc's names are part of its tiles.
- **Cells per row.** By eye the grids of days are alike; the tool counts 7 to 11 cells in our rows and 11 to 13 in Zocdoc's.
- **Card height at 390.** Each of our cards ends with a button for the next open time; in the archive only a few have one.
- **Top bar at 390.** The saved results page has no header on a phone; Zocdoc's script draws it. On the other pages the strip and the header are 112 px high, Zocdoc's 136.

## What still differs by eye

### Home
- Signed in, My Visitwise follows the search: on the left the next visits and the care team, on the right the doctors saved lately and the Well Guide; on a phone all in one column. The header has a bell and the account's menu instead of Log in and Sign up. The strip at the top shows the site's date.
- The dentists have no photograph and read "No reviews yet"; Zocdoc's all have both. The lines about what share of patients was pleased are missing: nobody published them for our list.
- Carriers have our own marks, hospitals are words, not logos. 33 carriers and 68 plans against "1,000+" and "over 10,000".
- All drawings are ours. Where Zocdoc has a photograph (the doctor at the laptop, the hand with the phone) we have a drawing, and a drawing stands where its QR code is.
- Ten cities in the city list, not twenty.
- The typeface is Figtree, as Zocdoc's own is not free. The archive shows its fallback, so our text looks a little bolder than the pictures on the right.

### Results
- Most rows have an outline instead of a photograph and "No reviews yet". On the first page two of ten have both.
- 15 pediatricians near 90034, ten on a page; the saved search found 44 in network and shows 19 rows, two of them sponsored.
- No sponsored rows, no "Patient Choice" and no "Top practices" badge: we cannot give them truthfully.
- The saved search had a plan (Aetna PPO), ours has none, so the line "In-network" is missing from the rows here. It appears once a plan is chosen.
- One grid of days where Zocdoc has tabs for in-person and video visits.
- Each row shows its pin's number. The map is ours, from Census data: roads, water and place names, without hills, parks or buildings. It shows the area of the pins on this page, so it is closer in than Zocdoc's.
- A Sort button at the right of the filters, and the site's date in the header. On a phone the filters begin with Map, which changes to List; the saved page has no such button in the pictures, but an agent saw one on Zocdoc's page.

### Profile
- The dimmed page behind the sheet is a drawing of our results page, without names.
- The booking card works. In the archive the same controls are grey, because the page's script does not run. Ours names the family's plan, says whether it is in network, and says that the open times are ours.
- The quote is marked as reworded, and 50 of the 342 reviews are there, five at a time. Zocdoc's page lists its 50 at once, so it is twice as long.
- Under the badges Zocdoc has a figure or a reason ("95% of patients waited less than 30 minutes"); ours say that the badge comes from the original listing. Two more lines are about the family and the languages.
- The list of accepted carriers names the same five, with our marks, and counts the insurers it does not name, where Zocdoc counts plans ("200+ more in-network plans").
- The family's own review is in a yellow box above the published ones. It is made up and only the family sees it.
- The questions are worded by us and answered from the record.
- No pair at 390: below 1,024 px the saved page is blank. Ours is in `shots-app-full/provider-390.webp`.

### Specialties
- Every specialty has its count in the city. Five are grey, because nobody of that kind is listed in Los Angeles. At 1280 px two of those take a second line.
- Another drawing in the blue band.

### A specialty in a city
- 32 pediatricians, ten on a page; Zocdoc counts 315 and lists 40, so its page is three times as long.
- Most rows without a photograph and without reviews, and with "(not confirmed by the insurer)" where the plan link is ours.
- No claim that anybody is verified, no testimonials, no press logos.
- Zocdoc's long medical text about the specialty is missing. Four short questions about this list stand there instead.
- "Next available" shows only for somebody with no open time in the week, and the first page here has none, because it is sorted by the soonest time.

Pages without a pair: booking, visits and the account. Reaching them on Zocdoc needs a real booking or a signed-in patient. They use the same parts as the public pages. Their order follows what an agent saw of Zocdoc's signed-in pages on 2027-01-01, in words, without a picture.

## Width of the pages

The width each page is laid out at, in windows of 1920 / 1280 / 390 px. Bold is wider than the window.

| Pair | Zocdoc | Visitwise | Our texts past the window or cut |
| :--- | :--- | :--- | :--- |
| home | 1920 / 1280 / 390 | 1920 / 1280 / 390 | 0 / 0 / 0 |
| results | 1920 / **1,426** / 390 | 1920 / 1280 / 390 | 0 / 0 / 0 |
| provider | 1920 / 1280 / blank | 1920 / 1280 / 390 | 0 / 0 / 0 |
| specialties | 1920 / 1280 / 390 | 1920 / 1280 / 390 | 0 / 0 / 0 |
| specialty-city | 1920 / 1280 / 390 | 1920 / 1280 / 390 | 0 / 0 / 0 |

The browser test "phone width" checks every kind of page at 390 px with the same `page-width.js`. Heights in px:

| Pair | Zocdoc | Visitwise |
| :--- | :--- | :--- |
| home | 6,647 / 6,283 / 8,273 | 7,216 / 7,188 / 10,702 |
| results | 6,236 / 6,212 / 8,167 | 3,640 / 3,640 / 4,944 |
| provider | 12,727 / 12,878 / blank | 6,361 / 6,401 / 9,563 |
| specialties | 1,827 / 1,815 / 3,943 | 1,885 / 1,918 / 4,397 |
| specialty-city | 17,373 / 19,135 / 29,442 | 5,622 / 5,970 / 9,056 |

## Wording

`wording-audit.py` compares our texts with the visible text of the five archives. It fails on a run of four or more words that the two share, and on 47 names, slogans and labels of Zocdoc's. [`wording-audit.txt`](wording-audit.txt) has both runs:

- the strings of `gui/`: 0 shared runs and 0 names;
- the text of 519 rendered pages, 12,132 different lines: 0 shared runs and 0 names.

No sentence, question or slogan is Zocdoc's. **Short labels are shared on purpose** where the control or the section is the same, so that somebody who knows the one site finds the way on the other: "Find care", "Book online", "Sign up", "How it works", "View more availability", "Condition, procedure or doctor name", "City, state or ZIP", "Insurance carrier and plan", "List your practice on …", "Become an EHR partner", and section titles such as "Popular visit reasons", "Education and background" and "Frequently asked questions". The audit lists every one of them with its count, and every short text that is the same as one of Zocdoc's. It leaves out what we must copy as published: names, credentials, schools, addresses, plans, specialties, visit reasons, badges, dates and reviewers' labels.

Zocdoc's signed-in pages are in no archive, so the audit cannot compare with them. Their names and their order came to us as an agent's notes, in its words: "Well Guide", "Recently saved", "Appointment history", "Sign out" and the seven headings of Settings are shared on purpose as well. What stands under them is ours.

## The reference pictures

**These are Zocdoc's pages, © Zocdoc, Inc., shown only to compare the layout.** They are not ours to license, and we will remove them on request. The archives stay on the author's machine.

| Pair | Address | Saved (Pacific time) |
| :--- | :--- | :--- |
| home | `https://www.zocdoc.com/` | 2026-12-18 01:24:15 |
| specialties | `https://www.zocdoc.com/specialty` | 2026-12-18 01:24:37 |
| specialty-city | `https://www.zocdoc.com/pediatricians/los-angeles-13122pm` | 2026-12-18 01:25:05 |
| results | `https://www.zocdoc.com/search?…`: pediatricians, pediatric consultation, 90034, Aetna PPO | 2026-12-18 01:25:35 |
| provider | `https://www.zocdoc.com/doctor/…` | 2026-12-18 01:52:29 |

They were saved from the author's own browser session, not signed in, with the browser's "Webpage, Single File". The results page is the one search that was submitted; the plan is a sample, nobody's coverage. No booking control was used.

`redact-ref-shots.py` drew them without a network. Names of clinicians, practices, addresses, ratings and photographs are business facts and stay. Grey boxes cover what patients wrote, their names, and the home page's location field, where Zocdoc had filled in its guess of the browser's area. They were drawn for version 2 and are the same pictures, only compressed again.

`app-shots.py` covers the same on our pages: on the profile 6 names and 6 texts at each width, nothing on the others, and it stops if one can still be read. The family's own review is made up and stays.

All pictures are WebP. A page taller than 16,000 px is scaled down to that height; the phone picture of the specialty page is cut in the middle and its lower half stands to the right of the upper one.

## Repeat it

From the repository root, with Docker, cwebp and ImageMagick, and Playwright for Python 1.56 in `PLAYWRIGHT_DEPS`:

```sh
node apps/visitwise/gui/serve.cjs --port 8820                                         # prints the access link; leave it running
apps/visitwise/evidence/layout/measure.sh '<access link>'                             # measures, draws, and logs the account out at the end
apps/visitwise/evidence/shrink-pictures.sh apps/visitwise/evidence/layout 45

node apps/visitwise/evidence/layout/audit-pages.cjs > paths.txt                       # the pages for the audit; use a fresh Host
python3 apps/visitwise/evidence/layout/rendered-text.py '<access link>' rendered.txt paths.txt
python3 -I apps/visitwise/evidence/layout/wording-audit.py <archives> apps/visitwise/gui rendered.txt apps/visitwise/data/catalog/index.json
```

With the archives, `measure-ref.sh <archives>` measures Zocdoc's pages again and `redact-ref-shots.py` draws them, both without a network.
