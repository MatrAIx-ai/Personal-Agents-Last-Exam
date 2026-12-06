# Turnrow and StubHub: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill. The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` (the checkout's `main` base, `a4bce02`). It compares Turnrow's web page with StubHub's pages (saved by the contributor from live sessions), as the GUI standard asks: `docs/gui-standard.md`, part 3.
- **How it measures:** both sides are opened in a real browser at the same viewport, and the structure the browser laid out is compared: top bar, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review; it is not App acceptance.

**Status: complete.** All 5 expected pairs are scored, at 1360 x 900 on both sides. Every other original page is N/A, with its reason in [Pairs not measured](#pairs-not-measured-na-with-the-reasons).

## Result

**Desktop, 1360 x 900: a pass.** Average **0.74** over 5 pairs against the pass mark of 0.50 (`complete: true`). The fifth pair's measured facts are the same as the checkout pair's (see below), so the four pairs with distinct facts average 0.72. No pair is below 0.50, so no page was changed for this measurement: the page measured is the package of `701e779`, as revised before. The fifth pair, `event-price-breakdown`, was added later (see below); the dialog was not changed either.

| Pair | StubHub page (as saved) | Turnrow route and state | Score |
| --- | --- | --- | ---: |
| `event-listing-selected` | The checkout page of one listing: event picture, "Order summary", 2 x $535.82, "Total price $1,072", Price breakdown, FanProtect; nothing bought, nothing entered | `#/show/show-sable-coast-1212/2//mkt-sable-coast-1212-102`: the cheapest 2-ticket listing chosen, so the order summary with the event picture and the seat view opens above the listings | 0.81 |
| `event-price-breakdown` | A checkout of the same event (another listing: Section 12B, Row 2, 2 x $514.28) with its "Price Breakdown" dialog open (opened from the order summary): Tickets 2 x $437.20, Fees 2 x $77.08, Total price $1,029, a close button; the checkout stays visible, dimmed, behind it | The same route as `event-listing-selected`, then a click on **Price breakdown** in the order summary: Turnrow's "Price breakdown" dialog (Tickets, Fees, Total price, the fee rule, Close) over the dimmed page | 0.81 |
| `explore-home` | StubHub's home page, signed in as saved: search box, Recently viewed, favourite team, Popular events | `#/explore`: Explore events, upcoming events as cards by month | 0.78 |
| `explore-search` | StubHub's results page for the search "concert": performer tiles, "1000+ events" as rows (date, performer, venue, See tickets) | `#/explore//concert`: Concerts, the category filter of Explore (see below) | 0.70 |
| `event-page` | The event page of the same event: event picture, title, time and venue, the map pane on the left, listings with their seat-view pictures on the right, quantity "2 tickets" | `#/show/show-sable-coast-1212`: Sable Coast, Wexley Pavilion, Sat Dec 12 2026, quantity 2, "Lowest price" | 0.58 |

The numbers are in [layout-compare.txt](layout-compare.txt); the report page [report/index.html](report/index.html) shows each pair's two pictures side by side with its score and structure table. It opens from a checkout, because GitHub shows HTML as source; it loads nothing from elsewhere.

### What differs, from the worst rows

- **`event-listing-selected`, 0.81:** both are two columns (picture and details left, order summary right; 658 and 624 px). The worst rows: list row height (the list the skill finds is 40 px tall on StubHub's page and 125 px on Turnrow's, whose rows are its listing rows) and top bar height (88 against 113: Turnrow keeps its brand bar and tab row on every page).
- **`event-price-breakdown`, 0.81:** the skill measures the page's structure, and a modal dialog, which both sides draw over a dimmed page, does not change the structure it reads: both sides' facts are the same as those of `event-listing-selected` (same columns, rows, top bar and picture share), so the score is the same, 0.81. **The score does not measure the dialog itself.** The dialogs, looked at side by side in the report: both are a white rounded card, centred over the dimmed page, with the heading "Price breakdown", the rows Tickets (2 x $437.20 against 2 x $48.00 on Turnrow's page, the listing chosen there), Fees, a bold "Total price" and a way to close it (an X on StubHub, a Close button on Turnrow). StubHub's card is about 480 x 300 px and Turnrow's about 620 x 285 px (read off the pictures); Turnrow adds one sentence naming its fee rule. Nothing was changed in the dialog: it already has the same parts in the same order.
- **`explore-home`, 0.78:** both have a 4-across card row at 287-302 px and a 3-cell list. The worst rows: StubHub's picture share (18%; none is measured on Turnrow's Explore home), the list row height (354 against 171) and the top bar (168 against 113). The picture share counts only pictures at least 100 px on each side, and the thumbnails of Turnrow's Explore cards are under 100 px, so `candidate.json` records no picture share for this page.
- **`explore-search`, 0.70:** 3 cards across on both sides. The worst rows: the top bar (28 against 113), cells per row (five on StubHub's result rows, one in Turnrow's cards) and content width (1137 against 671: Turnrow's three cards across fill 671 px, while StubHub's rows fill the page width).
- **`event-page`, 0.58:** see the flagged pair below.

### The flagged pair: `event-page`

The skill reports that `event-page` is more alike another reference page, `event-price-breakdown` (0.81; `event-listing-selected`, also 0.81, has the same facts), than its own reference (0.58) and asks for a look at the side-by-side. It was looked at in the report: both are the event page of one event, with Turnrow's section map and listings against StubHub's map pane and listings; the other reference pages are the checkout of a listing of the same event and its price dialog. The flag comes from the saved reference page, not from a wrong pairing:
- **The map is blank in the saved page.** StubHub draws the section map on a map canvas that was empty in the saved file, so the left pane has no text and no picture. The facts then say the page's content starts at x = 663 (the listing column) and is 681 px wide, against Turnrow's 105 and 1152, and a picture share of 91% (the canvas) against Turnrow's 12%. Those three rows account for most of the gap.
- **The page's own scroll.** StubHub's event page is a window-high app whose listing column scrolls inside it, so the reference picture shows the first window only, which is the skill's stated limit for a page that scrolls inside an inner container.
- **What does agree:** two columns (100%), list row width (543 against 624, 87%) and height (141 against 125, 89%); cells per row differ (3 against 2).
- Nothing was changed in the app for this pair: the score is above 0.50, and the GUI revision of the event page (thumbnail row, section map, seat-view pictures, listing rows) was done in earlier commits.

### The `explore-search` pairing

The saved search is for the word "concert". Turnrow's text search matches a show's title, performer, team or venue, and no show has "concert" in those, so `#/explore/concert` says "No upcoming events" (measured first: 0.03, because an empty results page has no cards or rows). What StubHub shows for "concert" is the Concert Tickets category: concert events by date. Turnrow's equivalent is the Concerts filter of Explore (`#/explore//concert`, the category in the address), which lists the upcoming concerts as cards. That is the pair. It is the same kind of page (a results page: a heading, a filter row, a count and the events), and the picture shows it. Turnrow has no performer tiles above the results; StubHub's tiles were skeleton boxes in part of the saved page.

## Files

| File | What |
| --- | --- |
| `reference.json`, `candidate.json` | The measured facts of StubHub's pages and of Turnrow's, `facts_version` 9; each `shot` points at the report's copy of the picture |
| `layout-compare.txt` | The scores and, for each page, the compared structures |
| `report/index.html`, `report/shots/` | The report page and the 10 pictures it shows (5 pairs), stored once |
| `reference.cleaning.json` | For each StubHub page: what was removed before measuring, the facts it changed, and what was blurred in its picture |
| `capture/measure.py` | The capture script: the pair list, the removal and the blur on the reference side |
| `capture/slim.sh`, `capture/finish.py` | The lossless picture slimmer; the step that stores each picture once |

## How it was measured

From the repository root, with Playwright 1.56.0 (Python 3.13) and installed Google Chrome 158.0.8127.108 (`channel="chrome"`, headless). The Turnrow side ran on the public Web Host (`runtime/web/server.cjs`) through `apps/turnrow/examples/web.cjs`, at the package commit `701e779`. Only `apps/turnrow/evidence/` differs between that commit and the one that holds this folder.

```sh
L=apps/turnrow/evidence/layout
node apps/turnrow/examples/web.cjs --run layout-after --port 8800        # prints the access link, ACCESS_URL
python3 $L/capture/measure.py ref $L/reference.json $L/shots-ref --mhtml DIR   # DIR: the saved pages (outside the repository)
python3 $L/capture/measure.py app $L/candidate.json $L/shots-app "$ACCESS_URL"
sh $L/capture/slim.sh $L/shots-*/*.jpg
cd $L && S=../../../../skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_compare.py reference.json candidate.json --title "Turnrow and StubHub (1360 x 900)" > layout-compare.txt
python3 capture/finish.py .
```

- **Viewport:** 1360 x 900, `device_scale_factor` 1, on both sides.
- **Settle time:** 2,500 ms for the saved pages and 1,500 ms for Turnrow after the skill's own load wait. Turnrow's pages are measured once `#app` reports a finished render (`aria-busy="false"`).
- **`capture/measure.py`** imports the skill's own `FACTS`, `CHALLENGE`, `load`, `shoot`, `shot_name` and `summary`, and writes the skill's JSON shape. `--only NAME` measures one pair and replaces only its entry.
- **Pictures:** the skill saves JPEG at quality 70; `slim.sh` optimises them losslessly with `jpegtran`; `finish.py` points each `shot` at the report's copy and removes the capture folders.
- **When:** the pages were saved on 2026-12-06 between 21:58 and 22:00 UTC; both sides were measured on 2026-12-06 at about 22:15 UTC. The `event-price-breakdown` page was saved on 2026-12-06 at about 22:29 UTC and measured on 2026-12-06 at about 22:55 UTC with `--only event-price-breakdown` (the Host started on the same data, `layout-after`); the report was then assembled again in the order of the commands above.
- **Turnrow's state:** Ines Varela's account in the evaluation dataset (`apps/turnrow/data/evaluation/`, fully synthetic) at its clock, Thursday 3 December 2026, 09:00 Pacific. The event is Sable Coast (a concert at Wexley Pavilion, Port Ellery, Sat 12 Dec 2026); the listing is the cheapest 2-ticket listing.
- **Reproducing:** running `layout_compare.py` again on the committed facts files with `--no-report` reproduces `layout-compare.txt` byte for byte; its text does not depend on the pictures. A report run after `finish.py` should go elsewhere (`--report DIR2`).

## Reference pages: what each is

The reference pages are MHTML files the contributor saved from live sessions of StubHub with Chrome's "Save as, Webpage, Single File". They are kept outside the repository (in a `PALE-captures/turnrow` folder in the contributor's home directory), because an MHTML holds the whole page and can hold personal data. The facts name each by its file name only. The browser title of each was printed and each picture was looked at, to be sure it is the page named; none is a sign-in, error, cookie, region or bot-check page.

| File | Browser title | Source address pattern | Is it the page named? |
| --- | --- | --- | --- |
| `explore-home.mhtml` | "Buy sports, concert and theater tickets on StubHub!" | `https://www.stubhub.com/` | Yes: the home page (search box, Recently viewed, favourite team, Popular events; the lower rows were still loading, so they are grey boxes). |
| `explore-search.mhtml` | The same site title | `https://www.stubhub.com/secure/Search?q=concert` | Yes: the results for "concert", with "1000+ events" and the event rows. Part of its upper area was still loading (empty boxes in place of tiles). |
| `event-page.mhtml` | "Olivia Rodrigo Inglewood Tickets \| January 12, 2027 \| StubHub" | `https://www.stubhub.com/<performer>-tickets/event/<number>/`, quantity 2, sorted by lowest price | Yes: the event page of Olivia Rodrigo at Intuit Dome, Tue 12 Jan 2027, with its listings. The map pane was empty in the saved file. |
| `event-listing-selected.mhtml` | "09:38 left to complete purchase \| Olivia Rodrigo" | `https://checkout.stubhub.com/secure/buy/checkout` | Yes: the checkout page for one listing of that event (Section 22B, Row 2, 2 tickets): picture, Order summary, 2 x $535.82, Total price $1,072, Price breakdown, FanProtect. Nothing entered, nothing bought. |
| `event-price-breakdown.mhtml` | "09:52 left to complete purchase \| Olivia Rodrigo" | the same checkout address | Yes: the checkout of another listing of the same event (Section 12B, Row 2, 2 tickets; the `event-listing-selected` page is Section 22B) with the "Price Breakdown" dialog open: Tickets 2 x $437.20, Fees 2 x $77.08, Total price $1,029. Nothing entered, nothing bought. The dialog is visible when the file is rendered (checked in the picture). |
| `checkout-payment.mhtml` | "09:53 left to complete purchase \| Olivia Rodrigo" | the same checkout, at its payment step | Yes: the card form with empty fields and the payment methods. Not used: no Turnrow page matches it (below). |

All five paired pages show one event, Olivia Rodrigo at Intuit Dome on Tue 12 Jan 2027, and a listing of it (the two checkout pages are two different listings: Section 22B and Section 12B).

## Cleaning: what was removed from the reference pages, and the facts it changes

`capture/measure.py` removes one thing before measuring. The contributor's browser had the Rakuten Cash Back extension, whose overlay is a shadow-DOM host appended to `<body>`: a 1,382 px tall block that draws a huge "R" over the lower part of the saved page. It is the browser's, not StubHub's. It was removed from all five pages (it is on every saved page), and each removal is recorded in `reference.cleaning.json`. Removing it changes two facts: `event-page`'s picture share, 49% with the overlay and 91% without (the page is only as tall as the window, so the empty map canvas covers most of it), and `event-price-breakdown`'s, 11% with it and 19% without. Nothing else was removed: StubHub's own content, including its empty map and loading boxes, is measured as saved.

## Blur: the published reference pictures

After measuring, and in the picture only, every StubHub picture is blurred with one CSS filter, `blur(10px)`: each `<img>`, `<picture>`, `<video>`, `<canvas>` and `<iframe>`, each element with a background picture (event photos, seat views, performer pictures, the artists' portraits), each account control (the avatar in the top bar, whose SVG is a head and shoulders), and each personalised area of a signed-in page: location pickers and chips (with the locate arrow beside them), and the sections headed "Recently viewed" / "Recently played", "Your favourite ...", "For you", "Recommended for you", followed or saved items and watchlists of the account. On the saved pages this blurs, in `explore-home`, the location chip, the "Recently viewed" row and the "Your favourite team" row with its fixtures, and, in `explore-home` and `explore-search`, the location picker. The checkout pages (with and without the price dialog) and the event page have no such area (each was looked at at full size; in the price dialog's picture the event avatar at the top left and the large event photo are blurred, and no account control, name or location is shown). Interface text, event names, dates, prices and public performer names stay readable. What was blurred is counted in `reference.cleaning.json` (`personalised area`, `location picker`). The facts are measured before the blur, so it changes no fact and no score. Turnrow's pictures are Wikimedia Commons photographs of kinds of subjects and are not blurred.

## Pairs not measured (N/A), with the reasons

Following the skill and the GUI standard, these are in neither measurement list.

| Turnrow page or step | Original page it would pair with | N/A reason |
| --- | --- | --- |
| Payment step (none in Turnrow) | `checkout-payment`: StubHub's checkout at its payment step; `event-price-breakdown-payment` was not opened: unused (N/A: no payment step) | Saved, but **no Turnrow page matches it**: Turnrow has no card entry or payment-method step (the card on file is a label and Buy takes a maximum total). Not paired. |
| The "How many tickets?" dialog on the event page | `event-quantity` | **Not collected:** no capture of it exists. |
| Explore with a category, city and date range applied (`#/explore//concert/Port%20Ellery/2026-12-01/2026-12-31`) | `explore-filtered` | **Not collected:** no capture of a filtered StubHub search exists. (The saved search is a plain "concert" search; its Concerts pairing is `explore-search`.) |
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
- The Turnrow pages show only the synthetic dataset.
