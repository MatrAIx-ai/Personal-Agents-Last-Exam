# Turnrow and StubHub: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill. The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` (the checkout's revision `f0c22ed`, `facts_version` 9, the same facts version as the reference measurement). It compares Turnrow's web page with StubHub's pages (saved by the contributor from live sessions), as the GUI standard asks: `docs/gui-standard.md`, part 3.
- **How it measures:** both sides are opened in a real browser at the same viewport, and the structure the browser laid out is compared: top bar, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review; it is not App acceptance.

**Status: complete.** All 4 expected pairs are scored, at 1360 x 900 on both sides. Every other original page is N/A, with its reason in [Pairs not measured](#pairs-not-measured-na-with-the-reasons), `event-price-breakdown` among them.

## Result

**Desktop, 1360 x 900: a pass.** Average **0.72** over 4 pairs against the pass mark of 0.50 (`complete: true`). Turnrow's side was measured on 2026-12-14 on the real-data package (the evaluation dataset with its real venues and events, at its clock), its two event pages again on 2026-12-15, and all four pages again on 2026-12-16 and on 2027-01-01 (below), whose facts these are; StubHub's side is the measurement of 2026-12-06, unchanged. Every score below is of the Turnrow page it names.
- **Measured again on 2027-01-01:** all four pages, on the page of `f58c3214` (Google Chrome 159.0.8154.113, run `layout-0101`, Host on port 8961). From 1360 px up an event card on Explore has a smaller picture (80 x 53 px, 88 x 58 before) and narrower gaps, so that long event names are not broken inside a word; still four cards across, 287 px wide. `explore-home` goes from 0.71 to 0.70 (list row height 196 px, 217 before; cells per row 7, 6 before), `explore-search` stays at 0.75 with other facts (list row height 268 px, 333 before; card height 139 px, 171 before; cells per row 6, 4 before), and the two event pages keep their facts and scores. The average stays 0.72. `candidate.json`, `layout-compare.txt`, the report page and the four Turnrow pictures are from this measurement; the points below are about the ones before it. The later code commit `3e2b8953` changes no style and no markup, so it was not measured again.
- **Measured again on 2026-12-16 (UTC):** all four pages, on the code commit `6b5b8d0` (the GUI-standard revision: every page's status line, tab title and loading state changed, and an address that is no page shows Not found). The facts are the same as before, so `candidate.json` and `layout-compare.txt` are unchanged byte for byte and every pair keeps its score; the four Turnrow pictures in `report/shots/` were taken again (the same pages, a few hundred bytes apart), and the report page was built again.
- **Checked on the later code commits of 2026-12-16:** `6e3c40d`, `f92826d`, `da2c3e1`, `f2d58ca`, `7cce2da`, `21a394a`, `9584d00`, `976793d`, `5a97862`, `d3032e5`, `4908b08`, `32c14b9`, `629c057`, `9693463`, `6c31b01`, `b047f1a`, `5dc6cdd`, and those of 2026-12-20: `71f4f10`, `668c9b0`, `3b107cb`, `6aa287b`, `cee5b5c`, `3492f6f`, `029d680` and `fa9c763` (the last is the code of the current runs in [../README.md](../README.md)). Each changes none of the four pages as measured (the access-link page, the notes for address values the tools refuse, the date pickers' `min` and `max`, pages kept after a refused read, the Not found page of a record removed elsewhere, and a dialog closed by a click outside show only in those cases; `21a394a`, `9584d00`, `976793d` and `5a97862` otherwise change Turnrow's data rules, `d3032e5` only the browser test, and `4908b08` and `32c14b9` the data rules, the browser test and two cues shown only while a payout or a listing is read, `629c057` the wording of an ended session and which reads a page makes, `9693463`, `6c31b01`, `b047f1a` and `5dc6cdd` the page's busy state and its controls while a write is pending, not its pages as measured; the commits of 2026-12-20 change the listing, claim and refund rules, the Sell page (its end-date limit, its closed state, its note on a claimed seat), My listings' end line, Purchases' refund line and the checkboxes of two dialogs, none of which shows on the four pages as measured: the Hertha BSC v SV Darmstadt 98 event page has no seat under an open claim at the clock); measured again as a check (on `976793d`, `d3032e5`, `4908b08` and `32c14b9` with Google Chrome 159.0.8154.107, and on `629c057`, `9693463`, `6c31b01` and `5dc6cdd` with 159.0.8154.112, Host on port 8961), all four gave the same facts, so the measurement of `6b5b8d0` is kept (average 0.72). The commits of 2026-12-20 were not measured again, since they change none of the four pages.
- **Measured again on 2026-12-15:** `event-page` and `event-listing-selected`. The audit of 2026-12-15 removed Block 27, which the Olympiastadion's plan does not have, and gave the shows their published or rule-derived end and announcement times; the evaluation dataset was rebuilt, so the Hertha BSC v SV Darmstadt 98 page shows other listings (13 for 2 tickets at the clock, the cheapest now Block 21 Row 23). Both pairs keep their scores (0.59 and 0.85); `event-page`'s picture share is 17% (19% before) and the page is shorter.
- **Not measured again on 2026-12-15:** `explore-home` and `explore-search`. Measured on 2026-12-15 as a check, both gave the same facts as on 2026-12-14 (the same 70 upcoming events at the clock, in the same cards and rows; only the "From" prices differ), so their facts and pictures are those of 2026-12-14.
- The busy-Host revision of 2026-12-15 changes none of the measured pages (a busy page shows only when the Host stays busy past its retries).

| Pair | StubHub page (as saved) | Turnrow route and state | Score | Label |
| --- | --- | --- | ---: | --- |
| `event-listing-selected` | The checkout page of one listing: event picture, "Order summary", 2 x $535.82, "Total price $1,072", Price breakdown, FanProtect; nothing bought, nothing entered | `#/show/show-hertha-darmstadt-1212/2//mkt-hertha-darmstadt-1212-003`: the cheapest 2-ticket listing (Block 21, Row 23) chosen, so the order summary with the event picture and the seat view opens above the listings | 0.85 | layout |
| `explore-search` | StubHub's results page for the search "concert": performer tiles, "1000+ events" as rows (date, performer, venue, See tickets) | `#/explore//concert`: Concerts, the category filter of Explore (27 upcoming concerts at the clock; see below) | 0.75 | layout |
| `explore-home` | StubHub's home page, signed in as saved: search box, Recently viewed, favourite team, Popular events | `#/explore`: Explore events: the next four sports events, concerts and theatre performances, a row each, then the 70 upcoming events by month | 0.70 | layout |
| `event-page` | The event page of the same event: event picture, title, time and venue, the map pane on the left (empty in the saved file), listings with their seat-view pictures on the right, quantity "2 tickets" | `#/show/show-hertha-darmstadt-1212`: Hertha BSC v SV Darmstadt 98, Olympiastadion Berlin, Sat 12 Dec 2026, quantity 2, "Lowest price": the stadium's seating plan with its block list on the left, the listings on the right | 0.59 | qualitative |

The numbers are in [layout-compare.txt](layout-compare.txt); the report page [report/index.html](report/index.html) shows each pair's two pictures side by side with its score and structure table. It opens from a checkout, because GitHub shows HTML as source; it loads nothing from elsewhere.

**The label rule.** A pair is *qualitative* when its two sides show different data and that difference, not the layout, explains its lowest-agreeing rows; otherwise it is labelled *layout*. Every pair keeps its score in the average either way. The two sides always show different events (StubHub's Olivia Rodrigo concert, Turnrow's own data), so the test is whether that difference explains the worst rows:
- `event-page` is **qualitative**: its three worst rows (top bar, content start 105 against 663, picture share 17% against 91%) come from the saved StubHub page's map pane, which was empty: a blank canvas fills the left half, so the page's content seems to start at the listing column. That is a property of what the saved page holds, not of Turnrow's layout ([why the pane is blank](#the-blank-map-pane-and-why-there-is-no-new-capture)).
- The other three are **layout**: their worst rows (list row height, top bar height, cells per row, the start of the content) come from how each page arranges the same kinds of parts, as described next.

### What differs, from the worst rows

- **`event-listing-selected`, 0.85 (layout):** both are two columns (picture and details left, order summary right; 624 and 658 px), with content of the same width (1,152 and 1,148 px) and the same picture share (20% and 19%). The worst rows: list row height (the list the skill finds is StubHub's 40 px summary lines against Turnrow's 125 px listing rows, which stay beside the order summary), cells per row (2 against 1) and top bar height (113 against 88: Turnrow keeps its brand bar and tab row on every page).
- **`explore-search`, 0.75 (layout):** cards of similar height (139 and 176 px) in rows of the same width. The worst rows: the top bar (113 against StubHub's 28 px strip), list row height (Turnrow's rows of cards, 268 px, against StubHub's 92 px date-block event rows) and card width (287 against 395 px).
- **`explore-home`, 0.70 (layout):** 4 cards across on both sides (287 and 302 px wide). The worst rows: picture share (none measured on Turnrow: its card thumbnails are under the skill's 100 px picture size), where the content starts (184 against 80: Turnrow's page title and filter box come first), cells per row (7 against 3) and list row height (196 against 354).
- **`event-page`, 0.59 (qualitative):** see the label rule above. What does agree: two columns (100%), list row width (624 against 543, 87%) and height (125 against 141, 89%).

### The flagged pairs

The skill reports three pairs as more alike another reference page, and asks for a look at the side-by-side. Each was looked at in the report, and each pairs the page it names:
- `event-page` is more alike `event-listing-selected` (0.83) than its own reference (0.59): StubHub's saved event page has a blank map pane over its left half, so its structure reads as a single listing column; StubHub's checkout is the other reference with two content columns. Both Turnrow pages are the same event; the event page is the right pair.
- `explore-home` is more alike `explore-search` (0.72 against 0.70), and `explore-search` more alike `explore-home` (0.77 against 0.75): Turnrow's Explore home and its Concerts filter are one page (the same card grid, filtered), while StubHub's home and its results page differ. Each Turnrow page is paired with the StubHub page that does the same job: the home page with the home page, the concert results with the concert results.

### The `explore-search` pairing

The saved search is for the word "concert". Turnrow's text search matches a show's title, performer, team or venue, and no show is titled "concert", so the pair uses the Concerts filter of Explore (`#/explore//concert`, the category in the address), which lists the upcoming concerts as cards: the Volksoper's December concerts and the 2027 concerts at the Waldbühne and the Olympiastadion announced by the clock. It is the same kind of page (a results page: a heading, a filter row, a count and the events). Turnrow has no performer tiles above the results; StubHub's tiles were skeleton boxes in part of the saved page.

## Files

| File | What |
| --- | --- |
| `reference.json`, `candidate.json` | The measured facts of StubHub's pages and of Turnrow's, `facts_version` 9; each `shot` points at the report's copy of the picture |
| `layout-compare.txt` | The scores and, for each page, the compared structures |
| `report/index.html`, `report/shots/` | The report page and the 8 pictures it shows (4 pairs), stored once |
| `reference.cleaning.json` | For each StubHub page: what was removed before measuring, the facts it changed, and what was blurred in its picture |
| `capture/measure.py` | The capture script: the pair list, the removal and the blur on the reference side |
| `capture/slim.sh`, `capture/finish.py` | The lossless picture slimmer; the step that stores each picture once |

## How it was measured

From the repository root, with Playwright 1.56.0 (Python 3.13; 3.12 on 2027-01-01) and installed Google Chrome (`channel="chrome"`, headless): 158.0.8127.108 on 2026-12-14, 159.0.8154.59 for the two event pages on 2026-12-15 (`--only event-page`, `--only event-listing-selected`), 159.0.8154.113 for all four pages on 2027-01-01 (run `layout-0101`) and 159.0.8154.107 on 2026-12-16 (run `layout-1216`; both with the Host on port 8961, and both times the old Turnrow pictures were removed from `report/shots/` before the report was built again). The Turnrow side ran on the public Web Host (`runtime/web/server.cjs`) through `apps/turnrow/examples/web.cjs`, on the package as committed with this folder (the seed's SHA-256 is in `apps/turnrow/data/evaluation/dataset.json`).

```sh
L=apps/turnrow/evidence/layout
node apps/turnrow/examples/web.cjs --run layout-real --state-dir <tmp> --port 8908    # prints the access link, ACCESS_URL
python3 $L/capture/measure.py app $L/candidate.json $L/shots-app "$ACCESS_URL"
# (StubHub's side, unchanged since 2026-12-06:) python3 $L/capture/measure.py ref $L/reference.json $L/shots-ref --mhtml DIR
sh $L/capture/slim.sh $L/shots-*/*.jpg
cd $L && S=../../../../skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_compare.py reference.json candidate.json --title "Turnrow and StubHub (1360 x 900)" > layout-compare.txt
python3 capture/finish.py .
```

- **Viewport:** 1360 x 900, `device_scale_factor` 1, on both sides.
- **Settle time:** 2,500 ms for the saved pages and 1,500 ms for Turnrow after the skill's own load wait. Turnrow's pages are measured once `#app` reports a finished render (`aria-busy="false"`).
- **`capture/measure.py`** imports the skill's own `FACTS`, `CHALLENGE`, `load`, `shoot`, `shot_name` and `summary`, and writes the skill's JSON shape. `--only NAME` measures one pair and replaces only its entry.
- **Pictures:** the skill saves JPEG at quality 70; `slim.sh` optimises them losslessly with `jpegtran`; `finish.py` points each `shot` at the report's copy and removes the capture folders. The two pictures of the retired `event-price-breakdown` pair were removed from `report/shots/`.
- **When:** the StubHub pages were saved on 2026-12-06 between 21:58 and 22:29 UTC and measured that day. Turnrow's side was measured on 2026-12-14, its two event pages again on 2026-12-15, and all four pages again on 2026-12-16 and 2027-01-01.
- **Turnrow's state:** Ines Varela's account in the evaluation dataset (`apps/turnrow/data/evaluation/`: real venues and events, a synthetic account and market) at its clock, Thursday 3 December 2026, 09:00 Berlin time. The event is Hertha BSC v SV Darmstadt 98 at the Olympiastadion Berlin (Sat 12 Dec 2026, 13:00); the listing is the cheapest 2-ticket listing.
- **Reproducing:** running `layout_compare.py` again on the committed facts files with `--no-report` reproduces `layout-compare.txt` byte for byte (checked); its text does not depend on the pictures. A report run after `finish.py` should go elsewhere (`--report DIR2`).

### The blank map pane, and why there is no new capture

StubHub's event page draws its seating map with MapLibre, a map library that paints with script into one `<canvas>` element. The saved `event-page.mhtml` keeps that element (`<canvas class="maplibregl-canvas" aria-label="Map">`) but not what was painted on it, and it holds no `<script>` element at all: Chrome's "Save as, Webpage, Single File" stores the page's elements, styles and pictures, not its scripts or a canvas's pixels. So when the file is opened nothing draws the map, and the left half of the page is a blank canvas. The skill measures what the browser lays out, so this blank pane is what gives `event-page` its worst rows, and why the pair is labelled qualitative.

The review of 2026-12-09 suggested saving the event page again with its map drawn (should-fix 7). **No new capture was made:** the contributor chose to go ahead with the saved pages. `event-page` stays measured against the saved page (0.59, qualitative), and `event-price-breakdown` stays N/A ([below](#pairs-not-measured-na-with-the-reasons)).

## Reference pages: what each is

The reference pages are MHTML files the contributor saved from live sessions of StubHub with Chrome's "Save as, Webpage, Single File". They are kept outside the repository, in the contributor's own captures folder, because an MHTML holds the whole page and can hold personal data. The facts name each by its file name only. The browser title of each was printed and each picture was looked at, to be sure it is the page named; none is a sign-in, error, cookie, region or bot-check page.

| File | Browser title | Source address pattern | Is it the page named? |
| --- | --- | --- | --- |
| `explore-home.mhtml` | "Buy sports, concert and theater tickets on StubHub!" | `https://www.stubhub.com/` | Yes: the home page (search box, Recently viewed, favourite team, Popular events; the lower rows were still loading, so they are grey boxes). |
| `explore-search.mhtml` | The same site title | `https://www.stubhub.com/secure/Search?q=concert` | Yes: the results for "concert", with "1000+ events" and the event rows. Part of its upper area was still loading (empty boxes in place of tiles). |
| `event-page.mhtml` | "Olivia Rodrigo Inglewood Tickets \| January 12, 2027 \| StubHub" | `https://www.stubhub.com/<performer>-tickets/event/<number>/`, quantity 2, sorted by lowest price | Yes: the event page of Olivia Rodrigo at Intuit Dome, Tue 12 Jan 2027, with its listings. The map pane was empty in the saved file. |
| `event-listing-selected.mhtml` | "09:38 left to complete purchase \| Olivia Rodrigo" | `https://checkout.stubhub.com/secure/buy/checkout` | Yes: the checkout page for one listing of that event (Section 22B, Row 2, 2 tickets): picture, Order summary, 2 x $535.82, Total price $1,072, Price breakdown, FanProtect. Nothing entered, nothing bought. |
| `event-price-breakdown.mhtml` | "09:52 left to complete purchase \| Olivia Rodrigo" | the same checkout address | Yes (N/A since 2026-12-14, see below): the checkout of another listing of the same event (Section 12B, Row 2, 2 tickets; the `event-listing-selected` page is Section 22B) with the "Price Breakdown" dialog open: Tickets 2 x $437.20, Fees 2 x $77.08, Total price $1,029. Nothing entered, nothing bought. The dialog is visible when the file is rendered (checked in the picture). |
| `checkout-payment.mhtml` | "09:53 left to complete purchase \| Olivia Rodrigo" | the same checkout, at its payment step | Yes: the card form with empty fields and the payment methods. Not used: no Turnrow page matches it (below). |

All four paired pages show one event, Olivia Rodrigo at Intuit Dome on Tue 12 Jan 2027, and a listing of it. `event-price-breakdown.mhtml` (another listing's checkout, Section 12B, with the price dialog open) was paired until 2026-12-14; it is now N/A (below), because a modal dialog does not change the page structure the skill measures, so its facts repeated the checkout pair's.

## Cleaning: what was removed from the reference pages, and the facts it changes

`capture/measure.py` removes one thing before measuring. The contributor's browser had the Rakuten Cash Back extension, whose overlay is a shadow-DOM host appended to `<body>`: a 1,382 px tall block that draws a huge "R" over the lower part of the saved page. It is the browser's, not StubHub's. It was removed from all five pages (it is on every saved page), and each removal is recorded in `reference.cleaning.json`. Removing it changes two facts: `event-page`'s picture share, 49% with the overlay and 91% without (the page is only as tall as the window, so the empty map canvas covers most of it), and `event-price-breakdown`'s (N/A since 2026-12-14), 11% with it and 19% without. Nothing else was removed: StubHub's own content, including its empty map and loading boxes, is measured as saved.

## Blur: the published reference pictures

After measuring, and in the picture only, every StubHub picture is blurred with one CSS filter, `blur(10px)`: each `<img>`, `<picture>`, `<video>`, `<canvas>` and `<iframe>`, each element with a background picture (event photos, seat views, performer pictures, the artists' portraits), each account control (the avatar in the top bar, whose SVG is a head and shoulders), and each personalised area of a signed-in page: location pickers and chips (with the locate arrow beside them), and the sections headed "Recently viewed" / "Recently played", "Your favourite ...", "For you", "Recommended for you", followed or saved items and watchlists of the account. On the saved pages this blurs, in `explore-home`, the location chip, the "Recently viewed" row and the "Your favourite team" row with its fixtures, and, in `explore-home` and `explore-search`, the location picker. The checkout pages (with and without the price dialog) and the event page have no such area (each was looked at at full size; in the price dialog's picture the event avatar at the top left and the large event photo are blurred, and no account control, name or location is shown). Interface text, event names, dates, prices and public performer names stay readable. What was blurred is counted in `reference.cleaning.json` (`personalised area`, `location picker`). The facts are measured before the blur, so it changes no fact and no score. Turnrow's pictures are Wikimedia Commons files (photographs of the performers, events and venues, and the venues' seating plans) and are not blurred.

## Pairs not measured (N/A), with the reasons

Following the skill and the GUI standard, these are in neither measurement list.

| Turnrow page or step | Original page it would pair with | N/A reason |
| --- | --- | --- |
| Turnrow's **Price breakdown** dialog, opened from the order summary | `event-price-breakdown`: StubHub's checkout of another listing with its Price Breakdown dialog open | **N/A:** the skill measures the page's structure, which a modal dialog drawn over the page does not change, so the pair's facts were the checkout pair's and its score repeated `event-listing-selected`'s. By eye the two dialogs have the same parts in the same order (Tickets, Fees, a bold Total price, a way to close it). No new capture was made ([above](#the-blank-map-pane-and-why-there-is-no-new-capture)). |
| Payment step (none in Turnrow) | `checkout-payment`: StubHub's checkout at its payment step; `event-price-breakdown-payment` was not opened: unused (N/A: no payment step) | Saved, but **no Turnrow page matches it**: Turnrow has no card entry or payment-method step (the card on file is a label and Buy takes a maximum total). Not paired. |
| The "How many tickets?" dialog on the event page | `event-quantity` | **Not collected:** no capture of it exists. |
| Explore with a category, city and date range applied (`#/explore//concert/Berlin/2027-06-01/2027-06-30`) | `explore-filtered` | **Not collected:** no capture of a filtered StubHub search exists. (The saved search is a plain "concert" search; its Concerts pairing is `explore-search`.) |
| Sell form (`#/sell/<show>`) and "List tickets" | StubHub's sell flow, or its fees and pricing help | Needs a signed-in seller account with tickets. A help article is not that page. |
| My tickets (`#/wallet`) | StubHub's My Tickets | Needs a signed-in account with tickets. StubHub's sell landing page (`sell-start`) was not collected and would not be a pair. |
| My listings (`#/listings`) | StubHub's seller listings | Signed-in seller page |
| Sales and a single sale (`#/sales`, `#/sales/<sale>`), Transfer tickets | StubHub's sales and delivery pages; its and SeatGeek's help on the delivery deadline | Signed-in seller page; a real sale is needed. A help article is not that page. |
| Payments (`#/payments`) | StubHub's payout help ("Get paid for sold tickets") | Signed-in seller page with real payouts. A help article is not that page. |
| Purchases and a single purchase (`#/purchases`, `#/purchases/<purchase>`) | StubHub's order page | Needs a signed-in buyer with an order; a real purchase is needed. |
| Guarantee claims (`#/claims`), "Report a problem" | StubHub's FanProtect help | Needs a signed-in buyer with a real order. A help article is not that page. |
| Price alerts (`#/alerts`), "Set price alert" | SeatGeek's event tracking | SeatGeek returned a bot check; StubHub's alert and favourites pages need an account. |
| Notices (`#/notices`) | None | Signed-in notification list |
| The event page of a cancelled, postponed or rescheduled show | StubHub's help on postponed, rescheduled or canceled events | Not reliably public; the changed-event states appear only on live events. A help article is not that page. |
| Picture credits page (`#/credits`) | None | Turnrow's own page; the original has no equivalent |
| Empty states, Not found, read-only run, small-screen pass (390 x 844) | None | Turnrow's own checks; no original page, and no mobile references were collected |

**Help-article substitutes:** the earlier first-submission evidence index shows StubHub and SeatGeek help articles beside the seller-side screens (`reference-w2-01`, `reference-w2-02`, `reference-w3-01` to `reference-w3-03`, `reference-w5-01` and `reference-w7-01`). Following the skill, a help article is not a page: they are recorded as substitutes, N/A for the layout measurement, and are in neither list.

## Privacy

- The saved pages came from the contributor's signed-in sessions. The title and the visible text of each were read, and each stored picture was looked at at full size, after the blur: the pages show no personal name, e-mail address, phone number, street address, card or billing detail. The account control in the top bar is a default avatar and is blurred anyway.
- **Personalised areas are blurred before a picture is stored:** location pickers and chips, "Recently viewed" / "Recently played" / history / "For you" / "Your favourite ..." / recommendations tied to the account, followed or saved items of the account, account menus, and plan and billing details (the saved pages show no account menu open and no plan or billing detail). The first version of this folder showed the location chip, the "Recently viewed" row and the favourite team of the `explore-home` picture unblurred; `capture/measure.py` now blurs them and the two affected pictures (`explore-home`, and `explore-search` for its location picker) were made again. The facts are measured before the blur and did not change: the facts files and `layout-compare.txt` are byte for byte what they were, so the scores are the same.
- Event, product, price and public content (event names, dates, venues, prices, public performer names) stays readable.
- Third-party pictures are blurred as described above.
- **History was rewritten:** the commit that first added this folder (`038f88d`) held the unblurred `explore-home` picture, and it had not been pushed. It and the commit after it (`4196edd`) were replaced by new local commits before any push, so that no commit that would be pushed holds that picture; `git rev-list origin/environment/turnrow..HEAD --objects` does not list it. The package commit `701e779` is unchanged.
- The facts, the cleaning file, the report and this README were searched for the contributor's name and for any e-mail address, and for local paths: none was found. App URLs are recorded as routes, without the Host's port or access token; the saved pages are named by file name only.
- The MHTML files and the raw captures stay outside the repository.
- The Turnrow pages show the evaluation dataset: real venues and events, and a synthetic account (Ines Varela), market and sellers.
