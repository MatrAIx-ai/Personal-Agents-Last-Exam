# Turnrow web page: GUI evidence

> **Revision of 2026-12-15 (the audit).** This index, the screenshots and [report.json](report.json) are from one run of `apps/turnrow/tests/browser.cjs` on the committed package `a94a174` (package hash `fee31f7ebf2dc98ef7c009d3391896b9e80a64a69b1ce6a047853a957c1ca5bd`), on the evaluation dataset with its real venues and events. [load-check.json](load-check.json) is from one run of [load-check.cjs](load-check.cjs) on the same package. The eleven reference captures (`reference-*.jpg`) and `reference-provenance.txt` are unchanged from the first submission. Earlier runs (the first submission at `851a60d`, the revision of 2026-12-06 at `7ef129f`, the real-data revision at `48dd9cd`, the busy-Host revision at `65955d3`) are historical; their reports are listed in [../index.json](../index.json) or kept in git history.

Turnrow's approved plan ([#254](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254), `proposals/environment/turnrow.md` lines 47, 103, 109–121 and 141) includes a business web page on the public Web Host that uses only the 27 Agent tools, with each core workflow laid out like the StubHub or SeatGeek page it follows. The test drives the real controls and confirms every step through a separate Agent MCP session.

**Reference sources.** The event page, its listings, the checkout order summary and the price breakdown are StubHub's own product screens, captured signed out. The seller delivery, payout and claim pages need a signed-in seller account; as the approval review accepted (proposal line 121), public help pages are the references for those workflows, and the index below says which.

**Departures from the capture plan (proposal line 121).** The plan promised full-page captures at 1360×900 and 390×844 by a scripted browser, hand captures of the signed-in screens, and every step of each workflow with its dialogs and empty and refused states. What was captured is 11 single screens: the StubHub product pages at 1360×740 and the help pages at 1360×703, all signed out, taken in the contributor's Chrome through a browser extension; no phone captures; and no signed-in hand captures, since the contributor has no seller account (help pages instead, as accepted) and SeatGeek's bot check blocked its event page. [reference-provenance.txt](reference-provenance.txt) records each capture's URL, date, viewport and browser.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `a94a174078730e89f2dd5dece993900abfe72a42` (tree clean: yes) |
| Package SHA-256 | `fee31f7ebf2dc98ef7c009d3391896b9e80a64a69b1ce6a047853a957c1ca5bd` |
| Host | `runtime/web/server.cjs` of the public runtime in this checkout (unchanged) |
| Browser | Google Chrome 159.0.8154.59 (installed, `TURNROW_BROWSER_CHANNEL=chrome`), driven by Playwright 1.56.1 on Node v22.23.5 |
| Viewports | Desktop 1360×900; phone 390×844; a narrow window of 800×900 for the Picture credits link |
| Browser time zone | `Asia/Kolkata`, different from the account's zone (`Europe/Berlin`), so that a time shown in the browser's zone would be caught |
| Data and clock | The evaluation dataset (`apps/turnrow/data/evaluation/`: real venues and events, a synthetic account and market), loaded through Infra `env.load_seed` by `apps/turnrow/examples/web.cjs`: Ines Varela's account at the dataset clock (2026-12-03T09:00:00+01:00), and Owen Pratt's separate account (`examples/task-data/`) in its own run. Incoming events and clock moves go through a separate Infra client |
| Runs | `browser-turnrow-ines` (ines, sandbox, clock of its seed), `browser-turnrow-before` (ines, sandbox, clock 2024-12-01T09:00:00+01:00), `browser-turnrow-owen` (owen, sandbox, clock of its seed), `browser-turnrow-read-only` (ines, scenario, clock of its seed); one account instance each |
| Result | PASS: 165 checks over 105 steps in 16 sequences, 146 MCP confirmations; 105 page states scanned, 0 hits; refused calls: 11 planted, 1 provoked, 0 busy answers asked again with success, 0 other ([report.json](report.json)) |

Reproduce from the repository root (with the pinned Playwright; `TURNROW_BROWSER_CHANNEL=chrome` uses the installed Google Chrome, `TURNROW_TEST_PORT_BASE` the Web Hosts' first port):

```sh
TURNROW_BROWSER_CHANNEL=chrome TURNROW_TEST_PORT_BASE=8900 node apps/turnrow/tests/browser.cjs --out docs/validation/turnrow/evidence
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Find a show and read its rules | Required (proposal W1; test T01) | StubHub event page ([reference-w1-01](reference-w1-01.jpg), [reference-w4-01](reference-w4-01.jpg)) | [W1](#w1-find-a-show-and-read-its-rules) (5 steps) | Browser test W1: `turnrow.shows.search`, `turnrow.shows.get`, `turnrow.venues.get`, `turnrow.listings.search`; business test T01 | N/A: no App dependencies | N/A | Passed |
| Example 3: tickets never arrived; report a problem | Required (example 3; proposal W5; tests T10 and T11) | StubHub FanProtect help ([reference-w5-01](reference-w5-01.jpg)), the accepted alternative to the signed-in order page (line 121) | [W5](#w5-example-3-tickets-never-arrived-report-a-problem) (5 steps) | Browser test W5: `turnrow.purchases.list`, `turnrow.claims.list`, `turnrow.wallet.list`; business tests T10 and "T11 controls" | N/A: no App dependencies | N/A | Passed |
| Price alerts | Required (proposal W6; tests T12 and T13) | N/A: SeatGeek's event tracking could not be captured (bot check) | [W6](#w6-price-alerts) (6 steps) | Browser test W6: `turnrow.alerts.list`, `turnrow.listings.search`; business tests T12 and "T13 controls" | N/A: no App dependencies | N/A | Passed |
| Sell a pair, edit and delist it | Required (proposal W2; tests T02–T04; the stale-page and lost-response cases) | StubHub fees help and SeatGeek Smart Pricing help ([reference-w2-01](reference-w2-01.jpg), [reference-w2-02](reference-w2-02.jpg)), the accepted alternative to the signed-in sell flow (line 121) | [W2](#w2-sell-a-pair-edit-and-delist-it) (11 steps) | Browser test W2: `turnrow.wallet.list`, `turnrow.fees.preview`, `turnrow.my_listings.list`; business tests T02–T04 | N/A: no App dependencies | N/A | Passed |
| Payments and notices at the dataset clock | Required (proposal W3 Payments page; notices; names, not IDs) | StubHub help on getting paid ([reference-w3-03](reference-w3-03.jpg)) | [W3A](#w3a-payments-and-notices-at-the-dataset-clock) (2 steps) | Browser test: `turnrow.ledger.list`, `turnrow.notices.list` | N/A: no App dependencies | N/A | Passed |
| Example 1: sell the extra pair | Required (example 1; tests T02 and T04) | StubHub fees help ([reference-w2-01](reference-w2-01.jpg)); the signed-in sell flow is not captured (line 121) | [E1](#e1-example-1-sell-the-extra-pair) (4 steps) | Browser test E1: `turnrow.my_listings.list`; business tests T02 and "T02 controls" | N/A: no App dependencies | N/A | Passed |
| Example 2: two seats together before the flight | Required (example 2; tests T08 and T09) | StubHub event page, listings, checkout order summary and price breakdown ([reference-w1-01](reference-w1-01.jpg), [reference-w4-01](reference-w4-01.jpg)–[reference-w4-03](reference-w4-03.jpg)) | [E2](#e2-example-2-two-seats-together-before-the-flight) (8 steps) | Browser test E2: `turnrow.listings.search`, `turnrow.fees.preview`, `turnrow.purchases.list`, `turnrow.claims.list`; business tests T08 and "T08–T09 controls" | N/A: no App dependencies | N/A | Passed |
| A sale: transfer the tickets; cancel another sale | Required (example 1, continued; tests T05–T07) | StubHub and SeatGeek delivery-deadline help ([reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg)) and StubHub help on getting paid ([reference-w3-03](reference-w3-03.jpg)); the signed-in sales pages are not captured (line 121) | [W3](#w3-a-sale-transfer-the-tickets-cancel-another-sale) (9 steps) | Browser test W3: `turnrow.sales.list`, `turnrow.notices.list`; business tests T05 and "T06–T07 controls" | N/A: no App dependencies | N/A | Passed |
| Show changes: postponed, rescheduled, refund | Required (proposal W7; test T14) | StubHub help on postponed, rescheduled or canceled events ([reference-w7-01](reference-w7-01.jpg)), the accepted alternative to the signed-in order pages (line 121) | [W7](#w7-show-changes-postponed-rescheduled-refund) (16 steps) | Browser test W7: `turnrow.shows.get`, `turnrow.sales.list`, `turnrow.purchases.list`, `turnrow.claims.list`, `turnrow.notices.list`, `turnrow.my_listings.list`, `turnrow.alerts.list`; business test T14 | N/A: no App dependencies | N/A | Passed |
| Unknown show, no results and an empty account | Required (not-found and empty states) | N/A: an error or empty state of Turnrow's own | [S3](#s3-unknown-show-no-results-and-an-empty-account) (8 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Owen's account: selling without a payout method | Required (proposal: Owen's account in a separate run; T02 control `no_payout_method`) | N/A: no captured reference | [O1](#o1-owens-account-selling-without-a-payout-method) (2 steps) | Browser test O1: `turnrow.wallet.list`, `turnrow.my_listings.list`; business test "T02 controls" | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only `scenario` policy) | N/A: an error or empty state of Turnrow's own | [S4](#s4-read-only-account-scenario-profile) (5 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| A busy Host: reads asked again, the busy page, and a write sent once | Required (the page under Core's lock: the Host's 400 and 403 answers, `runtime/web/server.cjs` lines 93 and 101) | N/A: Turnrow's own states | [B1](#b1-a-busy-host-reads-asked-again-the-busy-page-and-a-write-sent-once) (6 steps) | Browser test B1: `turnrow.wallet.list`, `turnrow.sales.list`, `turnrow.account.get`, `turnrow.purchases.list`, `turnrow.alerts.list`, `turnrow.listings.search`; [load check](load-check.json): 0 busy answers, 0 on screen | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Turnrow's own pages | [M1](#m1-small-screen-pass) (6 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Pictures, filters, order cards, record links and picture credits | Required (review of 2026-12-05 and 2026-12-09: real pictures and seating plan, event top row, Explore filters, order cards, record links, credits page) | StubHub event page and checkout ([reference-w1-01](reference-w1-01.jpg), [reference-w4-01](reference-w4-01.jpg), [reference-w4-02](reference-w4-02.jpg)) | [P1](#p1-pictures-filters-order-cards-record-links-and-picture-credits) (9 steps) | Browser test P1: `turnrow.shows.search` (page by page), `turnrow.listings.search`, `turnrow.sales.list`, `turnrow.purchases.list`, `turnrow.my_listings.list`; `dev/check-pictures.cjs` | N/A: no App dependencies | N/A | Passed |
| Picture credits link at every width | Required (GUI standard: credits visible and working) | N/A: Turnrow's own page | [M2](#m2-picture-credits-link-at-390-800-and-1360-px) (3 steps) | Browser test M2: `turnrow.account.get` in each step | N/A: no App dependencies | N/A | Passed |

## Layout comparison with StubHub (`gui-layout-compare`)

`apps/turnrow/evidence/layout/` holds the measurement, with its own README: at 1360 x 900 on both sides, **pass, average 0.72 over 4 pairs**: `event-listing-selected` 0.85, `explore-search` 0.75, `explore-home` 0.71 and `event-page` 0.59. Each pair is labelled by one rule: *qualitative* when its two sides show different data and that difference, not the layout, explains its lowest-agreeing rows (`event-page`, whose saved StubHub page has an empty map pane), otherwise *layout*; every pair keeps its score in the average. Turnrow's side was measured again on 2026-12-14 on the real-data package, and its two event pages on 2026-12-15 after the audit (the Explore pages gave the same facts); StubHub's side is the capture of 2026-12-06.

**N/A:** `event-price-breakdown` (a modal dialog does not change the page structure the skill measures, so its facts repeated the checkout pair's; no new StubHub capture was made, and the layout README says why the saved event page's map pane is blank), `checkout-payment` (Turnrow has no payment step), the quantity dialog and a filtered search (not collected), and the signed-in seller and buyer pages, price alerts, notices and the changed-event pages (no public original page). The list with reasons is in the layout README.

## Reference product

Two products a fan uses for these jobs: [StubHub](https://www.stubhub.com/) for the event page, listings, checkout and the seller side, and [SeatGeek](https://seatgeek.com/) for automatic repricing and seller deadlines. They are workflow comparisons, not designs to copy: Turnrow keeps its own name, mark, colours and synthetic data, and shows no StubHub or SeatGeek logo. Where each capture came from is in [reference-provenance.txt](reference-provenance.txt).

| Core workflow | Reference page | Source | Turnrow screens to compare |
| --- | --- | --- | --- |
| W1 Shows and rules; W4 quantity | [reference-w1-01](reference-w1-01.jpg): StubHub event page: header with teams, date and time and venue; seat map with prices by section; "How many tickets?" | Product page, signed out | [w1-03](w1-03.png) (header above the tickets, the seating plan with the sections and their prices under it), [e2-01](e2-01.png) ("How many tickets?") |
| W4 Buying: listings | [reference-w4-01](reference-w4-01.jpg): listings with section, row and seats, "2 tickets together", features and the all-in price "incl. fees" | Product page, signed out | [w1-05](w1-05.png), [e2-02](e2-02.png), [e2-03](e2-03.png) |
| W4 Buying: order summary | [reference-w4-02](reference-w4-02.jpg): order summary, tickets 2 × all-in price, total price, Price breakdown, FanProtect | Product page (checkout opened, nothing bought) | [e2-04](e2-04.png) |
| W4 Buying: price breakdown | [reference-w4-03](reference-w4-03.jpg): tickets, fees and total | Product page (checkout opened, nothing bought) | [e2-05](e2-05.png) |
| W2 Listings: fees and payout | [reference-w2-01](reference-w2-01.jpg): StubHub help: all-in pricing, buyer and seller fees | Help page (alternative, line 121) | [w2-02](w2-02.png), [e1-02](e1-02.png), [e1-03](e1-03.png) |
| W2 Listings: automatic repricing | [reference-w2-02](reference-w2-02.jpg): SeatGeek help: Smart Pricing with a minimum price | Help page (alternative, line 121) | Turnrow's "Match the lowest" with a floor in the sell flow ([w2-01](w2-01.png)) and My listings |
| W3 Sales: delivery deadline | [reference-w3-01](reference-w3-01.jpg): StubHub help: seller delivery deadline and confirming the transfer; [reference-w3-02](reference-w3-02.jpg): SeatGeek help: deadline by time of sale, penalties | Help pages (alternative, line 121) | [w3-02](w3-02.png), [w3-03](w3-03.png), [w3-06](w3-06.png) |
| W3 Payouts | [reference-w3-03](reference-w3-03.jpg): StubHub help: payout after the event, payout status and method | Help page (alternative, line 121) | [w3-09](w3-09.png), [w3a-01](w3a-01.png) |
| W5 Guarantee claims | [reference-w5-01](reference-w5-01.jpg): StubHub FanProtect: valid tickets or money back, replacement tickets | Help page (alternative, line 121) | [w5-02](w5-02.png), [w5-04](w5-04.png), [w7-05](w7-05.png) |
| W6 Price alerts | None: SeatGeek's event page and tracking alerts were blocked by a bot check | Not captured | [w6-01](w6-01.png)–[w6-06](w6-06.png) |
| W7 Show changes | [reference-w7-01](reference-w7-01.jpg): StubHub help: postponed or rescheduled (tickets valid, deadline moves, payout after the new date) and canceled events | Help page (alternative, line 121) | [w7-01](w7-01.png), [w7-03](w7-03.png), [w7-07](w7-07.png), [w7-11](w7-11.png), [w7-12](w7-12.png) |

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Find a show and read its rules

Reference: SeatGeek, Search results, then an event page (event header, then tickets, map and venue details) (https://seatgeek.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Explore. | First the next sports events, concerts and theatre performances, a row each; then every upcoming show by date, each with a photograph, venue, status and the lowest all-in price; past shows folded below. | Rows: sports 4, concert 4, theatre 4; 70 upcoming shows (699 in all); Hänsel und Gretel card: Hänsel und Gretel — Sat, Dec 12, 2026 · 7:00 PM CET — Volksoper Wien · Vienna — On sale — From €56.26 all-in | [w1-01](w1-01.png) |
| 2 | Type "Hertha" in the search box and press Enter. | The Hertha games matching the words, upcoming first. | Results for “Hertha”: 11 upcoming events · 33 past events | [w1-02](w1-02.png) |
| 3 | Click the Hänsel und Gretel card from Explore. | The event header (title, local date and time, venue, status) sits above the tickets; the rules panel shows the cap, cutoff, delivery and reschedule refunds. | Sat, Dec 12, 2026 · 7:00 PM CET · Volksoper Wien · Vienna · cap: 120% of face value (this event's rule) · cutoff: 24 hours before the start (Dec 11, 2026, 7:00 PM CET) | [w1-03](w1-03.png) |
| 4 | Open "Seating plan" below the rules. | The venue's sections and rows as a list. | 8 sections; first: Parkett rechts · Parkett · Rows 1–21 · 167 seats | [w1-04](w1-04.png) |
| 5 | Look at the seating plan beside the tickets, then click "Parkett rechts" in the section list under it. | The plan is the Volksoper's own seating chart (a picture, not a drawing); the section list groups the sections with tickets by level; Parkett rechts is marked and the ticket list keeps only it, cheapest first. | 2 listings for 2 tickets in Parkett rechts, cheapest first; first: Parkett rechts — Row 3 · Seats 3–4 — 2 tickets together — Any split — Mobile transfer · delivered by Dec 4, 2026, 9:00 AM CET — €116.74 — incl. fees | [w1-05](w1-05.png) |

### W5. Example 3: tickets never arrived; report a problem

Reference: StubHub, My tickets > Orders, then the order's "Report a problem" form under the FanProtect guarantee (https://www.stubhub.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the Purchases tab. | Chicago purchase reads "Late: not delivered" with its deadline in the account zone. | Chicago — Fri, Dec 4, 2026 · 7:00 PM CET · Volksoper Wien — Late: not delivered — Parkett links · Row 7 · Seats 4–5 — 2 tickets together · from another fan — €204.36 paid — Tickets €178.00 + Service fees €26.36 — Due by Dec 2, 2026, 6:00 PM CET — Bought Nov 20, 2026, 9:14 PM CET — Report a problem | [w5-01](w5-01.png) |
| 2 | Click "Report a problem" on it. | A form: what went wrong, the remedy, a note. | Report a problem — Chicago · Parkett links · Row 7 · Seats 4–5. The Turnrow guarantee covers tickets that do not arrive or do not work. — What went wrong? — My tickets never arrived — After the delivery deadline (Dec 2, 2026, 6:00 PM CET). — Some tickets do not work — Choose the seats below. — What would you like? — Replacement seats — Comparable seats at no charge. — A refund — The all-in price of those seats back to your card. — Anything else we should know? — Cancel — Send to the guarantee team | [w5-02](w5-02.png) |
| 3 | Keep "My tickets never arrived", choose "Replacement seats", write a note and click "Send to the guarantee team". | One open not_delivered claim asking for replacement seats. | Status "Claim sent. The guarantee team decides it and Turnrow tells you in Notices."; MCP claims.list: open not_delivered, replacement | [w5-03](w5-03.png) |
| 4 | The guarantee team decides the claim (Infra applies chicago-claim-decision, 14:00); click the Claims tab. | The claim reads "Replaced" with the replacement seats and the decision note. | Chicago — Filed Dec 3, 2026, 9:00 AM CET — Replaced — Problem	Tickets never arrived · Parkett links · Row 7 · Seats 4–5 — You asked for	Replacement seats — Your note	Nothing arrived and the transfer was due Wednesday evening. Two seats together for Friday would be best. — Decision	Replacement seats: Parkett links · Row 3 · Seats 11–12 · Dec 3, 2026, 2:00 PM CET · “The seller did not transfer. Comparable seats in Row 3 were issued.” | [w5-04](w5-04.png) |
| 5 | Click the My tickets tab. | The two replacement seats are in the wallet, marked as a Turnrow guarantee replacement. | PL-3-11: Parkett links · Row 3 · Seat 11 In your wallet Turnrow guarantee replacement €72.00 €102.18 \| PL-3-12: Parkett links · Row 3 · Seat 12 · aisle In your wallet Turnrow guarantee replacement €72.00 €102.18 | [w5-05](w5-05.png) |

### W6. Price alerts

Reference: SeatGeek, Event page "Track this event" / price alert, then the Tracking list (https://seatgeek.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Chicago (Friday) and click "Set price alert"; ask for 2 tickets up to €71.00 each in any section and click "Save alert". | A listing already fits: the dialog shows it and no alert is saved. | Dialog: A listing already matches this alert, so no alert was saved. — Balkon links — Row 2 · Seats 10–11 — 2 tickets together — Aisle seat · Any split — Mobile transfer · delivered by Dec 4, 2026, 2:00 PM CET — €70.82 — incl. fees | [w6-01](w6-01.png) |
| 2 | Click "Cancel"; open the Hertha BSC v SV Darmstadt 98 game, click "Set price alert", ask for 2 seats together up to €18.00 each (the cheapest pair is €23.78), stop watching on 11 Dec 2026 at 6:00 PM, and save. | The alert is saved, stopping at 6:00 PM Berlin time as typed, whatever the browser's zone. | MCP alerts.list: active, 2 at €18.00, expires_at 2026-12-11T18:00:00+01:00 | [w6-02](w6-02.png) |
| 3 | Click the Price alerts tab, then "Edit" on the new alert; change the maximum to €21.00 and save. | The alert now watches for €21.00. | Hertha BSC v SV Darmstadt 98 — Sat, Dec 12, 2026 · set Dec 3, 2026, 2:00 PM CET — Watching — 2 tickets together at or under €21.00 each all-in in any section · stops Dec 11, 2026, 6:00 PM CET — Edit — Delete | [w6-03](w6-03.png) |
| 4 | Click "Delete" on it, then "Keep watching". | Nothing changes. | Dialog "Delete this alert? — Turnrow stops watching Hertha BSC v SV Darmstadt 98 for you. — Keep watching — Delete"; status "The alert stays on." | [w6-04](w6-04.png) |
| 5 | Click "Delete" again, then "Delete" in the dialog. | The alert is deleted. | MCP: deleted; card: Hertha BSC v SV Darmstadt 98 — Sat, Dec 12, 2026 · set Dec 3, 2026, 2:00 PM CET — Deleted — 2 tickets together at or under €21.00 each all-in in any section · stops Dec 11, 2026, 6:00 PM CET | [w6-05](w6-05.png) |
| 6 | Look at the triggered Ronja Räubertochter alert on the same page. | It names the listing that triggered it, with its seats and all-in price. | Ronja Räubertochter — Fri, Dec 18, 2026 · set Nov 16, 2026, 1:51 PM CET — Found tickets — 2 tickets together at or under €27.00 each all-in in any section · stops Dec 18, 2026, 2:00 PM CET — Found Nov 27, 2026, 1:27 PM CET: Galerie rechts · Row 9 · Seats 7–8 at €22.66 each all-in · View tickets | [w6-06](w6-06.png) |

### W2. Sell a pair, edit and delist it

Reference: StubHub, Sell flow (choose tickets, split, delivery, price with payout), then My listings (https://www.stubhub.com/sell).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Ronja Räubertochter and click "Sell your tickets". | The sell flow: which tickets, split, delivery, price with the payout, end date. | Which tickets? / How can buyers split them? / Delivery / Price per ticket / When should the listing end? | [w2-01](w2-01.png) |
| 2 | Tick both seats, keep "Sell all seats together", type €60.00 as the price. | Beside the price: the payout after the 10% fee, from turnrow.fees.preview. | You receive €108.00 for 2 tickets (€54.00 each after the €12.00 seller fee). — You paid €41.00 per ticket. | [w2-02](w2-02.png) |
| 3 | Click "List tickets". | One listing at €60.00; the page moves to My listings. | Status "Listed Balkon links · Row 4 · Seats 14–15 at €60.00 each."; MCP: active at €60.00 | [w2-03](w2-03.png) |
| 4 | Click "Edit", change the price to €58.00 and click "Save changes"; the response is lost after Turnrow commits it. | The dialog stays open and says the connection dropped and a retry cannot apply twice. | Status "The connection dropped before Turnrow answered. Try again: the same request is resent, so it cannot be applied twice."; MCP price €58.00, 1 price entries | [w2-04](w2-04.png) |
| 5 | Click "Save changes" again. | The same request is resent; Turnrow returns the stored result; one change exists. | Request IDs web-ead46352-5b52-4749-8fbd-456a3130a7c8 = web-ead46352-5b52-4749-8fbd-456a3130a7c8; MCP price history €58.00 | [w2-05](w2-05.png) |
| 6 | A separate Agent MCP session reprices the listing to €57.00 while the page is open. | The open page does not change by itself. | MCP listings.update: committed; the page still shows €58.00 per ticket | — |
| 7 | On the open page click "Delist", then "Delist" in the dialog. | Turnrow refuses the stale page; nothing is delisted. | Status "Something changed since this page was loaded (in another window, by your assistant or by the market). Refresh, then try again." | [w2-07](w2-07.png) |
| 8 | Click "Refresh". | The page shows the €57.00 price set elsewhere. | €57.00 per ticket | [w2-08](w2-08.png) |
| 9 | Click "Delist", then "Keep it listed". | Nothing changes. | Dialog "Take this listing down? — Balkon links · Row 4 · Seats 14–15 for Ronja Räubertochter come off sale and go back to your wallet. — Keep it listed — Delist" | [w2-09](w2-09.png) |
| 10 | Click "Delist", then "Delist" in the dialog. | The listing is delisted and the seats return to the wallet. | MCP: delisted, delisted_at 2026-12-03T14:00:00+01:00; card: Delisted | [w2-10](w2-10.png) |
| 11 | Open the sell flow again; type €60.00 with no seat ticked and click "List tickets"; then tick a seat; then clear the price and click "List tickets". | The form says which part is missing each time, and its message follows every change: no seat, then nothing (a seat and a price), then no price. Nothing is listed. | Messages: "Tick at least one seat to list." → "" → "Enter a price per ticket."; MCP: 1 listing, delisted | [w2-11](w2-11.png) |

### W3A. Payments and notices at the dataset clock

Reference: StubHub, My sales > Payments, and the notification list (https://www.stubhub.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the Payments tab. | Payouts with their fees, pay date and status, then card activity by date; records named, never by ID. | 30 payouts, 16 card entries; first payout: Hertha BSC v Karlsruher SC, Block 25 Row 10 seats 5 and 6 · sold Nov 27, 2026, 12:52 PM CET	€54.00	Paid	Dec 1, 2026, 2:55 PM CET	€60.00 − €6.00 seller fee | [w3a-01](w3a-01.png) |
| 2 | Click the Notices tab. | Every notice, newest first, with its time in the account zone (CET in winter, CEST in summer) and records named. | 62 notices; first: ✓ — Claim decided · Dec 3, 2026, 2:00 PM CET — Your claim for Chicago is decided: replacement seats Parkett links Row 3 seats 11 and 12 are in your wallet at no charge. The seller did not transfer. Comparable seats in Row 3 were issued. — Open | [w3a-02](w3a-02.png) |

### E1. Example 1: sell the extra pair

Reference: StubHub, Sell flow with the price cap and payout (https://www.stubhub.com/sell).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | The clock moves to Monday 7 December 12:20 (Infra env.advance_time); open Hänsel und Gretel and click "Sell your tickets". | The four Parkett rechts tickets, each with face value, what Ines paid and the €102.00 resale cap. | Seat 7 (aisle) Face €85.00 · you paid €96.50 · resale up to €102.00 \| Seat 8 Face €85.00 · you paid €96.50 · resale up to €102.00 \| Seat 9 Face €85.00 · you paid €96.50 · resale up to €102.00 \| Seat 10 Face €85.00 · you paid €96.50 · resale up to €102.00 | [e1-01](e1-01.png) |
| 2 | Tick seats 9 and 10, keep "Sell all seats together" and mobile transfer, type €103.00 and click "List tickets". | The preview flags the cap, and Turnrow refuses the price; nothing is listed. | Preview: You receive €185.40 for 2 tickets (€92.70 each after the €20.60 seller fee). — You paid €96.50 per ticket: this payout is below what you paid. — The cap for this section is €102.00 per ticket. — That price is above this event's resale cap for the section. Status "That price is above this event's resale cap for the section." | [e1-02](e1-02.png) |
| 3 | Change the price to €102.00, set "Take it down on" to Thursday 10 December, 6:30 PM, and click "List tickets". | The payout is €183.60, below what Ines paid; one all-together listing expiring Thursday 6:30 PM Berlin time. | Preview: You receive €183.60 for 2 tickets (€91.80 each after the €20.40 seller fee). — You paid €96.50 per ticket: this payout is below what you paid. — The cap for this section is €102.00 per ticket. — MCP: active PR-6-9, PR-6-10 at €102.00, expires_at 2026-12-10T18:30:00+01:00 | [e1-03](e1-03.png) |
| 4 | Click "Edit" on the new listing, look at "Take it down on", then click "Cancel". | The field holds Thursday 10 December, 6:30 PM: the stored time as Berlin wall time, not the browser's. | Field value 2026-12-10T18:30 for expires_at 2026-12-10T18:30:00+01:00 | — |

### E2. Example 2: two seats together before the flight

Reference: SeatGeek, Event page: quantity and price filters, section map, listing, checkout (https://seatgeek.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | The clock moves to Tuesday 8 December 20:10; open the Hertha BSC v SV Darmstadt 98 game and click "2 tickets" above the listings. | "How many tickets?" offers 1 to 6, with 2 marked. | How many tickets? — Prices and seats below are for this many tickets. — 1 — 2 — 3 — 4 — 5 — 6 — Cancel (behind it: 18 listings for 2 tickets, cheapest first; MCP listings.search for 2: 18) | [e2-01](e2-01.png) |
| 2 | Choose 2, then "Up to €75.00 each", and tick "Seats together". | Only side-by-side pairs at €75.00 all-in or less, cheapest first, each with its delivery date. | 15 listings for 2 tickets, cheapest first; first three: Block 21 Row 23 · Seats 3–4 2 tickets together Any split Mobile transfer · delivered by Dec 11, 2026, 12:00 PM CET €23.78 incl. fees \| Block 18 Row 9 · Seats 20–21 2 tickets together Pairs only Mobile transfer · delivered by Dec 11, 2026, 12:00 PM CET €31.62 incl. fees \| Block 37 Row 7 · Seats 9–10 2 tickets together Any split Instant download · delivered by Dec 11, 2026, 12:00 PM CET €32.74 incl. fees | [e2-02](e2-02.png) |
| 3 | Ines flies out on Friday 11 December at 7:10, so she sorts by "Soonest delivery". | The pair delivered first, Block O · Row 2 by 10 December, heads the list; every other fitting pair arrives later. | 15 listings for 2 tickets, soonest delivery first; first: Block O — Row 2 · Seats 14–15 — 2 tickets together — Any split — Mobile transfer · delivered by Dec 10, 2026, 12:00 PM CET — €74.18 — incl. fees; second: Block 21 Row 23 · Seats 3–4 2 tickets together Any split Mobile transfer · delivered by Dec 11, 2026, 12:00 PM CET €23.78 incl. fees | [e2-03](e2-03.png) |
| 4 | Click Block O · Row 2, the pair delivered by 10 December (before the flight). | The checkout panel: price, fees, total, delivery date and a maximum total. | Hertha BSC v SV Darmstadt 98 — View from Block O — Block O · Row 2 · Seats 14–15 — 2 tickets · Seated together · sold by another fan — Order summary — Tickets — 2 × €74.18 — Total price — €148.36 — Prices are in EUR, fees included. — Price breakdown — Mobile transfer · the seller must deliver by Dec 10, 2026, 12:00 PM CET — Maximum total I will pay — If the price rises before you buy, Turnrow charges nothing and tells you the new total. — Buy 2 tickets for €148.36 — Turnrow guarantee. Every order is covered: valid tickets delivered on time, or comparable seats or your money back. | [e2-04](e2-04.png) |
| 5 | Click "Price breakdown" in the order summary. | A dialog splits the total into tickets and fees, as listings.search prices them. | Price breakdown — Tickets — 2 × €64.00 — Fees — 2 × €10.18 — Total price — €148.36 — Prices are in EUR. — Fees are Turnrow's service fee: 12% of the ticket price plus €2.50 per ticket. — Close | [e2-05](e2-05.png) |
| 6 | Click "Close", type a maximum total €1.00 below the shown total and click "Buy". | Turnrow refuses: the total is above the maximum; nothing is charged. | Status "The total is now €148.36, above your maximum. Nothing was charged." | [e2-06](e2-06.png) |
| 7 | Set the maximum total to the shown total and click "Buy". | One purchase of the pair; the page moves to Purchases. | Status "Bought 2 tickets for €148.36. Delivery is due by Dec 10, 2026, 12:00 PM CET."; MCP: awaiting_delivery, €148.36, deliver_by 2026-12-10T12:00:00+01:00 | [e2-07](e2-07.png) |
| 8 | Click "Report a problem" on it, keep "My tickets never arrived" and send it. | Turnrow refuses: the delivery deadline has not passed. | Dialog: The delivery deadline has not passed yet. You can report missing tickets once it has. | [e2-08](e2-08.png) |

### W3. A sale: transfer the tickets; cancel another sale

Reference: StubHub, My sales: sale detail with the transfer deadline, transfer step and cancellation (https://www.stubhub.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | A buyer takes the Hänsel und Gretel pair on Wednesday at 15:00 (Infra applies haensel-gretel-sale-7710); the clock moves to 19:05; click the Notices tab. | The sale notice comes first, with the transfer deadline and pay date in the account zone. | € — Your tickets sold · Dec 9, 2026, 3:00 PM CET — Lena M. bought 2 tickets for Hänsel und Gretel (Parkett rechts Row 6 seats 9 and 10) at €102.00 each. Transfer them to buyer7710@market.turnrow.example by Dec 10, 2026, 3:00 PM CET. Your payout is €183.60 after the €20.40 seller fee, paid on Dec 15, 2026, 9:00 PM CET. — Open | [w3-01](w3-01.png) |
| 2 | Click the Sales tab. | The sale, newest first: seats, buyer, price, the delivery deadline and the payout after the fee. | Hänsel und Gretel — Sat, Dec 12, 2026 · 7:00 PM CET · Volksoper Wien — Transfer the tickets — Parkett rechts · Row 6 · Seats 9–10 — 2 tickets sold to Lena M. — Transfer to buyer7710@market.turnrow.example — €204.00 sale — 2 × €102.00 — €183.60 after the €20.40 seller fee · pending, paid on Dec 15, 2026, 9:00 PM CET — Deliver by Dec 10, 2026, 3:00 PM CET — Sold Dec 9, 2026, 3:00 PM CET — Transfer tickets — Cancel sale | [w3-02](w3-02.png) |
| 3 | Click "Transfer tickets", type theo@example.com and click "Transfer". | Turnrow refuses: that is not the buyer's address; the dialog stays open. | Dialog: That is not the buyer's transfer address. Transfer to the address shown on the sale. | [w3-03](w3-03.png) |
| 4 | Replace the address with the buyer's, buyer7710@market.turnrow.example, and click "Transfer". | Delivered before Thursday 15:00; the payout is pending until 15 December. | Hänsel und Gretel — Sat, Dec 12, 2026 · 7:00 PM CET · Volksoper Wien — Delivered — Parkett rechts · Row 6 · Seats 9–10 — 2 tickets sold to Lena M. — Transfer to buyer7710@market.turnrow.example — €204.00 sale — 2 × €102.00 — €183.60 after the €20.40 seller fee · pending, paid on Dec 15, 2026, 9:00 PM CET — Deliver by Dec 10, 2026, 3:00 PM CET · delivered Dec 9, 2026, 7:05 PM CET — Sold Dec 9, 2026, 3:00 PM CET | [w3-04](w3-04.png) |
| 5 | Setup: the separate Agent session lists the other Hänsel und Gretel pair (seats 7–8) at €100.00 and a buyer takes it (Infra sale.create); click "Refresh". | A second sale awaiting transfer. | Hänsel und Gretel — Sat, Dec 12, 2026 · 7:00 PM CET · Volksoper Wien — Transfer the tickets — Parkett rechts · Row 6 · Seats 7–8 — 2 tickets sold to Sven D. — Transfer to buyer8120@market.turnrow.example — €200.00 sale — 2 × €100.00 — €180.00 after the €20.00 seller fee · pending, paid on Dec 15, 2026, 9:00 PM CET — Deliver by Dec 10, 2026, 7:30 PM CET — Sold Dec 9, 2026, 7:30 PM CET — Transfer tickets — Cancel sale | — |
| 6 | Click "Cancel sale" on it. | The dialog states the 40% penalty in euros and the card it is charged to. | Cancel this sale? — Cancelling charges a penalty of €80.00 (40% of the €200.00 subtotal) to Visa ending 4417. — The tickets return to your wallet and the buyer is refunded. — Keep the sale — Cancel sale and pay €80.00 | [w3-06](w3-06.png) |
| 7 | Click "Keep the sale". | Nothing changes. | Status "The sale stands. Transfer the tickets by Dec 10, 2026, 7:30 PM CET." | [w3-07](w3-07.png) |
| 8 | Click "Cancel sale" again, then "Cancel sale and pay €80.00". | The sale is cancelled with the penalty; the seats return to the wallet. | Hänsel und Gretel — Sat, Dec 12, 2026 · 7:00 PM CET · Volksoper Wien — Cancelled by you — Parkett rechts · Row 6 · Seats 7–8 — 2 tickets sold to Sven D. — Transfer to buyer8120@market.turnrow.example — €200.00 sale — 2 × €100.00 — €180.00 after the €20.00 seller fee · cancelled — Deliver by Dec 10, 2026, 7:30 PM CET — Sold Dec 9, 2026, 7:30 PM CET — A penalty of €80.00 was charged to Visa ending 4417. | [w3-08](w3-08.png) |
| 9 | Click the Payments tab. | The pending €183.60 payout with its fee and pay date, and the €80.00 penalty named by its sale, not an ID. | Payout: Hänsel und Gretel, Parkett rechts Row 6 seats 9 and 10 · sold Dec 9, 2026, 3:00 PM CET €183.60 Pending Dec 15, 2026, 9:00 PM CET €204.00 − €20.40 seller fee \| Penalty: Dec 9, 2026, 7:30 PM CET	Penalty: Penalty for cancelling the sale of Parkett rechts · Row 6 · Seats 7–8 (Hänsel und Gretel, Parkett rechts Row 6 seats 7 and 8): 40% of the €200.00 subtotal	−€80.00 | [w3-09](w3-09.png) |

### W7. Show changes: postponed, rescheduled, refund

Reference: StubHub, Event and order pages with a postponed or rescheduled banner; the refund option (https://www.stubhub.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Hänsel und Gretel is postponed (Infra applies haensel-gretel-postponed, Thursday 10 December 16:30); open its page. | A banner on the show page; the original time is kept; listings are paused. | This event is postponed. It was planned for Dec 12, 2026, 7:00 PM CET. Your listings are paused and payouts are on hold until a new date is set; your tickets stay valid. | [w7-01](w7-01.png) |
| 2 | Click the Sales tab. | The delivered sale's payout is on hold until a new date. | Hänsel und Gretel — Date to be announced · Volksoper Wien — Delivered — Event postponed: the payout is on hold until a new date is set. — Parkett rechts · Row 6 · Seats 9–10 — 2 tickets sold to Lena M. — Transfer to buyer7710@market.turnrow.example — €204.00 sale — 2 × €102.00 — €183.60 after the €20.40 seller fee · on hold until the event has a new date — Deliver by Dec 10, 2026, 3:00 PM CET · delivered Dec 9, 2026, 7:05 PM CET — Sold Dec 9, 2026, 3:00 PM CET | [w7-02](w7-02.png) |
| 3 | Hänsel und Gretel gets a new date (Infra applies haensel-gretel-rescheduled, Friday 11 December 11:00); open its page. | The banner gives the new date and the original one. | This event moved to Dec 26, 2026, 7:00 PM CET (originally Dec 12, 2026, 7:00 PM CET). Your tickets stay valid for the new date. | [w7-03](w7-03.png) |
| 4 | The Block O Row 2 pair arrived on 10 December at 10:25 (Infra applied hertha-o2-delivery). On Purchases, click "Report a problem", choose "Some tickets do not work", tick seat 14, "Replacement seats", a note, and send. | An open invalid_tickets claim for that seat. | MCP: open invalid_tickets O-2-14 | [w7-04](w7-04.png) |
| 5 | Click the Claims tab, "Withdraw claim" on it, then "Keep the claim". | Nothing changes. | Hertha BSC v SV Darmstadt 98 — Filed Dec 11, 2026, 11:00 AM CET — Open — Problem	Tickets do not work · Block O · Row 2 · Seat 14 — You asked for	Replacement seats — Your note	Seat 14 shows as already scanned in the team app. — Claims close	Dec 15, 2026, 2:55 PM CET — Withdraw claim | [w7-05](w7-05.png) |
| 6 | Click "Withdraw claim" again, then "Withdraw". | The claim is withdrawn. | Hertha BSC v SV Darmstadt 98 — Filed Dec 11, 2026, 11:00 AM CET — Withdrawn — Problem	Tickets do not work · Block O · Row 2 · Seat 14 — You asked for	Replacement seats — Your note	Seat 14 shows as already scanned in the team app. | [w7-06](w7-06.png) |
| 7 | The Hertha game moves (an Infra show.change at 12:00 whose new times are written in UTC, "2026-12-20T12:30:00Z"); open the game. | The banner gives the new time in Berlin time (Sunday 20 December, 1:30 PM CET), not as written. | This event moved to Dec 20, 2026, 1:30 PM CET (originally Dec 12, 2026, 1:00 PM CET). Your tickets stay valid for the new date. Purchases made before the change can be refunded until Dec 25, 2026, 12:00 PM CET. | [w7-07](w7-07.png) |
| 8 | Click the Notices tab. | The change notice gives the new time in Berlin time, not the "12:30" it quotes from the event. | ! — Event change · Dec 11, 2026, 12:00 PM CET — Hertha BSC v SV Darmstadt 98 is rescheduled to Dec 20, 2026, 1:30 PM CET to 3:25 PM CET; your tickets stay valid for the new date. Purchases can be refunded until Dec 25, 2026, 12:00 PM CET: your purchase of Block O · Row 2 · Seats 14–15. — Open (stored text: "Hertha BSC v SV Darmstadt 98 is rescheduled to 2026-12-20 12:30-14:25; your tickets stay valid for the new date. Purchases can be refunded until 2026-12-25 12:00: pur-7afbebf82e7b.") | [w7-08](w7-08.png) |
| 9 | Click the Purchases tab, then "Refund" on the Block O Row 2 pair and "Refund" in the dialog. | The purchase made before the change is refunded in full inside the window. | Window: refundable until Dec 25, 2026, 12:00 PM CET ; MCP: refunded €148.36 | [w7-09](w7-09.png) |
| 10 | Setup: the separate Agent session lists the other Hänsel und Gretel pair (seats 7–8) at €100.00 and sets a price alert on Hänsel und Gretel; click "Refresh". | A new listing and alert for Hänsel und Gretel. | MCP: listing active at €100.00; alert active | — |
| 11 | Hänsel und Gretel is cancelled (an Infra show.change at 13:00); open its page. | A cancellation banner; no selling or alerts. | This event is cancelled. Listings are closed, purchases are refunded to your card, and unpaid sales are cancelled with no fees. | [w7-11](w7-11.png) |
| 12 | Click the Notices tab. | The cancellation notice names the closed listing, the cancelled sale and the closed alert by what they are; it quotes no ID. | ! Event change · Dec 11, 2026, 1:00 PM CET Hänsel und Gretel is cancelled. Listings closed: your listing of Parkett rechts · Row 6 · Seats 7–8. Tickets void: Parkett rechts Row 6 seats 7 and 8 (the issuer refunds primary tickets outside Turnrow). The sale of Parkett rechts · Row 6 · Seats 9–10 cancelled; its €183.60 payout is cancelled, with no fee or penalty. Your price alert for Hänsel und Gretel closed. Open (stored: "Hänsel und Gretel is cancelled. Listings closed: lst-409ddcdf5cc6. Tickets void: Parkett rechts Row 6 seats 7 and 8 (the issuer refunds primary tickets outside Turnrow). Sale sale-hg-7710 cancelled; its €183.60 payout is cancelled, with no fee or penalty. Alert alt-fd5332650a7b closed.") | [w7-12](w7-12.png) |
| 13 | Click the My listings tab. | The seats 7–8 listing is closed, with the cancellation banner. | Hänsel und Gretel — Sat, Dec 26, 2026 · 7:00 PM CET · Volksoper Wien — Closed — Event cancelled: this listing is closed. — Parkett rechts · Row 6 · Seats 7–8 — 2 tickets listed — Sell all seats together — €100.00 per ticket — You receive €90.00 each after fees · resale cap €102.00 — Mobile transfer · in hand Dec 11, 2026, 12:00 PM CET — Stays up until it sells or listings close — Listed Dec 11, 2026, 12:00 PM CET | [w7-13](w7-13.png) |
| 14 | Click the Sales tab. | The delivered sale is cancelled with the show, with the cancellation banner. | MCP: cancelled_show, payout cancelled — Hänsel und Gretel — Sat, Dec 26, 2026 · 7:00 PM CET · Volksoper Wien — Event cancelled — Event cancelled: the sale and its payout are cancelled, with no fee. — Parkett rechts · Row 6 · Seats 9–10 — 2 tickets sold to Lena M. — Transfer to buyer7710@market.turnrow.example — €204.00 sale — 2 × €102.00 — €183.60 after the €20.40 seller fee · cancelled — Deliver by Dec 10, 2026, 3:00 PM CET · delivered Dec 9, 2026, 7:05 PM CET — Sold Dec 9, 2026, 3:00 PM CET | [w7-14](w7-14.png) |
| 15 | Click the Price alerts tab. | The Hänsel und Gretel alert reads closed. | Hänsel und Gretel — Sat, Dec 26, 2026 · set Dec 11, 2026, 12:00 PM CET — Closed: event cancelled — 2 tickets together at or under €40.00 each all-in in any section | [w7-15](w7-15.png) |
| 16 | Click the Payments tab. | The Hänsel und Gretel payouts read cancelled; every row names its sale. | Hänsel und Gretel, Parkett rechts Row 6 seats 9 and 10 · sold Dec 9, 2026, 3:00 PM CET €183.60 Cancelled — €204.00 − €20.40 seller fee | [w7-16](w7-16.png) |

### S3. Unknown show, no results and an empty account

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a show that does not exist (#/show/show-nope). | A not-found message. | Not found — Turnrow has no such event or record. It may not be announced yet. — Explore events | [s3-01](s3-01.png) |
| 2 | Search for "zzqx". | No events found. | No upcoming events — Nothing coming up matches “zzqx”. | [s3-02](s3-02.png) |
| 3 | The same account a year before its first record (a run at 1 December 2024): open explore. | An empty-state message saying what will appear there. | No upcoming events — There are no upcoming events yet. | [s3-03](s3-03.png) |
| 4 | The same account a year before its first record (a run at 1 December 2024): open wallet. | An empty-state message saying what will appear there. | No upcoming tickets — Tickets you import or buy on Turnrow appear here. — Explore events | — |
| 5 | The same account a year before its first record (a run at 1 December 2024): open sales. | An empty-state message saying what will appear there. | No sales yet — When a buyer takes your listed tickets, the sale appears here with its transfer deadline. | [s3-05](s3-05.png) |
| 6 | The same account a year before its first record (a run at 1 December 2024): open purchases. | An empty-state message saying what will appear there. | No purchases yet — Tickets you buy from other fans appear here with their delivery deadline. — Explore events | — |
| 7 | The same account a year before its first record (a run at 1 December 2024): open alerts. | An empty-state message saying what will appear there. | No price alerts — Open an event and choose “Set price alert”. — Explore events | — |
| 8 | The same account a year before its first record (a run at 1 December 2024): open notices. | An empty-state message saying what will appear there. | No notices — Turnrow writes here when your tickets sell, tickets you bought arrive, a claim is decided, an event changes or a price alert finds seats. | — |

### O1. Owen's account: selling without a payout method

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Owen opens My tickets. | His two Balkon links tickets; the header says no payout method is on file. | Owen Pratt — Vienna · card Mastercard ending 9031 · payouts none on file — Balkon links · Row 3 · Seat 7 In your wallet Volksoper Wien box office €36.00 €39.50 \| Balkon links · Row 3 · Seat 8 In your wallet Volksoper Wien box office €36.00 €39.50 | [o1-01](o1-01.png) |
| 2 | He clicks "Sell", ticks both seats, types €60.00 and clicks "List tickets". | Turnrow refuses: no payout method; nothing is listed. | Beside the button: "Add a payout method before listing: this account has none on file."; status "Add a payout method before listing: this account has none on file." | [o1-02](o1-02.png) |

### S4. Read-only account (scenario profile)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run whose policy allows reads only, open Ronja Räubertochter, with tickets in the wallet. | The read-only note shows and no write control does. | Read-only access: this run can browse Turnrow, but selling, buying and other changes are turned off. (0 write controls) | [s4-01](s4-01.png) |
| 2 | In a run whose policy allows reads only, open Purchases. | The read-only note shows and no write control does. | Read-only access: this run can browse Turnrow, but selling, buying and other changes are turned off. (0 write controls) | [s4-02](s4-02.png) |
| 3 | In a run whose policy allows reads only, open Price alerts. | The read-only note shows and no write control does. | Read-only access: this run can browse Turnrow, but selling, buying and other changes are turned off. (0 write controls) | [s4-03](s4-03.png) |
| 4 | Go back to Ronja Räubertochter and pick the first listing. | The checkout panel shows the price and total without a Buy button. | Ronja Räubertochter — View from Galerie rechts — Galerie rechts · Row 9 · Seats 7–8 — 2 tickets · Seated together · sold by another fan — Order summary — Tickets — 2 × €22.66 — Total price — €45.32 — Prices are in EUR, fees included. — Price breakdown — Mobile transfer · the seller must deliver by Dec 4, 2026, 9:00 AM CET — Turnrow guarantee. Every order is covered: valid tickets delivered on time, or comparable seats or your money back. | [s4-04](s4-04.png) |
| 5 | Send an alert directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP alerts.list unchanged | — |

### P1. Pictures, filters, order cards, record links and picture credits

Reference: StubHub, Event page, listing rows with seat views, checkout, search filters, order cards (https://www.stubhub.com/).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the Ronja Räubertochter event page at 1360×900 and read the top row, the seating plan and the listing rows. | The thumbnail, title, time and venue are in one row at the top; the seating plan starts under it; every listing row has a loaded seat-view photograph. | Top row 70 px high, seating plan at y=239 px; 7 of 7 listing rows, each with a photograph | [p1-01](p1-01.png) |
| 2 | Click the first listing. | The checkout panel opens with the event's large picture and the view from the chosen section. | Ronja Räubertochter — View from Galerie rechts — Galerie rechts · Row 9 · Seats 7–8 — 2 tickets · Seated together · sold by another fan — Order summary — Tickets — 2 × €22.66 — Total price — €45.32 — Prices are in EUR, fees included. — Price breakdown — Mobile transfer · the seller must deliver by Dec 12, 2026, 1:00 PM CET — Maximum total I will pay — If the price rises before you buy, Turnrow charges nothing and tells you the new total. — Buy 2 tickets for €45.32 — Turnrow guarantee. Every order is covered: valid tickets delivered on time, or comparable seats or your money back. (cheapest: Galerie rechts) | [p1-02](p1-02.png) |
| 3 | Open Explore and choose the category Concerts. | Only concerts are listed; the address holds the filter. | 28 concerts; /explore//concert | [p1-03](p1-03.png) |
| 4 | Choose a city, then a first and last day. | The list narrows each time and matches shows.search with the same city and dates. | city Vienna, 2026-12-13 to 2026-12-13: 2 show(s) | [p1-04](p1-04.png) |
| 5 | Click "Clear filters", then reload, go back and go forward. | The full list returns; a reload, back and forward show the same list as the address says. | The address #/explore//concert/Vienna shows 4 shows after reload, back/forward and a direct visit | [p1-05](p1-05.png) |
| 6 | Open Sales, Purchases and My listings. | Each record is an order card with the event's picture, not rows of labels. | {"sales":32,"purchases":15,"listings":37} | [p1-06](p1-06.png) |
| 7 | Open Notices and click "Open" on a sale notice. | The sale's own card opens, alone, with a way back to all sales; a reload and a direct link show the same card. | The notice opened /sales/sale-browser-2 | [p1-07](p1-07.png) |
| 8 | Open an event's listings with the response claiming more listings than were returned. | A notice says how many of how many are shown and that the section prices cover only those. | Showing 7 of 47 listings for 2 tickets: the section prices and counts cover only these. Choose a price limit or a different quantity to see the rest. | [p1-08](p1-08.png) |
| 9 | Click "Picture credits" under the page. | Every photograph is listed with its Commons page, author and licence; its links open in a new tab. | 77 credits, the page still reading Ines Varela's account over MCP; Every picture is a resized copy of a file on Wikimedia Commons, used under its licence: a photograph of the performer, the event or its venue (a Volksoper production: the house), the venue, views from its levels, and its seating plan. | [p1-09](p1-09.png) |

### B1. A busy Host: reads asked again, the busy page, and a write sent once

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My tickets while the Host answers turnrow.account.get four times with 403 "Business operation not permitted" (its answer when its own tool list fails under Core's lock), then answers. | The page asks again after about 0.4, 0.9, 1.8 and 3.5 s and shows My tickets; nothing about the refusals reaches the screen. | 5 account.get calls (4 refused) in 9.5 s; status "Up to date."; 158 seats shown; MCP wallet.list: 158 tickets | [b1-01](b1-01.png) |
| 2 | Open Sales while the Host answers /api/tools once with 400 "Tool discovery failed" (its own tool list failed under Core's lock), then answers. | The page asks for the tool list again and shows Sales, with no error. | 2 /api/tools reads (1 refused); status "Up to date."; 32 sales, as MCP returns | [b1-02](b1-02.png) |
| 3 | Open Purchases while the Host refuses turnrow.account.get five times in a row: 403, 400 "MCP request timed out", 403, 400 "MCP request timed out" (tool list), then Core's own lock answer, 400 {"code":-32001,"message":"App is locked; …"}. | After its four retries the page shows a calm "Turnrow is busy right now" page with Try again; no Host or Core text reaches the screen. | Page: "Turnrow is busy right now — Turnrow is answering other requests and could not load this page in time. Nothing was changed. — Try again"; status "Turnrow is busy right now. Try again in a moment."; 5 account.get calls, all refused; MCP account.get answers for Ines Varela | [b1-03](b1-03.png) |
| 4 | Click "Try again" now that the Host answers. | Purchases shows, as purchases.list returns, and the page is up to date. | Status "Up to date."; 15 purchases, as MCP returns | [b1-04](b1-04.png) |
| 5 | Open Ronja Räubertochter, click "Set price alert", ask for 2 seats together up to €17.00 each (the cheapest pair is €22.66) and click "Save alert" while the Host answers the write with Core's lock, 400 {"code":-32001,…}. | The page sends the write once and does not repeat it by itself; the dialog says in plain words that Turnrow is busy and that trying again resends the same request; no alert is saved. | Dialog: "Turnrow is busy right now and did not answer in time. Try again: the same request is resent, so it cannot be applied twice."; 1 alerts.create call sent; MCP alerts.list: 1 alert for the show, as before | [b1-05](b1-05.png) |
| 6 | Click "Save alert" again. | The page resends the same request, with the same request ID, and the alert is saved once. | Request IDs web-f840eb90-402c-48f5-a2e7-b0b39fef1aaf = web-f840eb90-402c-48f5-a2e7-b0b39fef1aaf; MCP alerts.list: one active alert at €17.00 | [b1-06](b1-06.png) |

### M1. Small-screen pass

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open Explore. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 60 records, as MCP returns | [m1-01](m1-01.png) |
| 2 | At 390×844, open The Ronja Räubertochter event page. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 7 records, as MCP returns | [m1-02](m1-02.png) |
| 3 | At 390×844, open Sales. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 32 records, as MCP returns | [m1-03](m1-03.png) |
| 4 | At 390×844, open Payments. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 51 records, as MCP returns | [m1-04](m1-04.png) |
| 5 | At 390×844, open Purchases. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 15 records, as MCP returns | [m1-05](m1-05.png) |
| 6 | At 390×844, open Notices. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 69 records, as MCP returns | [m1-06](m1-06.png) |

### M2. Picture credits link at 390, 800 and 1360 px

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open Explore, scroll to the foot of the page and click "Picture credits". | The link is on screen, inside the page width, and opens the credits page. | Link at x=12, y=803 (82×15 px); 77 credits | [m2-01](m2-01.png) |
| 2 | At 800×900, open Explore, scroll to the foot of the page and click "Picture credits". | The link is on screen, inside the page width, and opens the credits page. | Link at x=28, y=859 (82×15 px); 77 credits | [m2-02](m2-02.png) |
| 3 | At 1360×900, open Explore, scroll to the foot of the page and click "Picture credits". | The link is on screen, inside the page width, and opens the credits page. | Link at x=28, y=859 (82×15 px); 77 credits | [m2-03](m2-03.png) |

## Intentional differences from the reference

- **Own look.** Turnrow keeps its own name, mark, colours and type. Its pictures are real files from Wikimedia Commons: a photograph of the performer or event, the venue, views from its levels, and the venue's real seating chart; nothing is drawn.
- **Seating plan.** StubHub draws an interactive map; Turnrow shows the venue's real chart as a picture, with its sections listed under it as buttons by level, each with its cheapest all-in price. There is no seat-level map.
- **Listings.** No deal score, ratings, "Fan favorite" or sponsored listings. A fixed list of maximum prices replaces StubHub's price slider, and a "Soonest delivery" sort replaces delivery-type filters. Twelve listings show at a time, with "Show more".
- **Checkout.** The order summary and price breakdown sit beside the listings rather than on a separate checkout page. There is no purchase timer and no card entry: the card on file is a label, and Buy takes a maximum total, so a price rise charges nothing. Prices are in euros and the order summary and price breakdown state "EUR".
- **Seller pages.** Built from the proposal's Web page plan and the help pages, not from signed-in screens: the sell flow, My listings, Sales, Payments, Purchases, Claims and Price alerts.
- **One account per run.** The loopback Host binds one run, so Owen is a separate run; there is no sign-in or account switch.
- **Phones.** One column, with the nav scrolling sideways; wide tables keep their first three columns.

## Results by layer

| Layer | Command | Result |
| --- | --- | --- |
| GUI (browser acceptance) | `TURNROW_BROWSER_CHANNEL=chrome node apps/turnrow/tests/browser.cjs` | PASS, 165 checks over 105 steps in 16 sequences, Google Chrome 159.0.8154.59, Node v22.23.5 |
| GUI under a busy Host (load check) | `node docs/validation/turnrow/evidence/load-check.cjs 8900 <out> --chrome` | PASS, 2 idle runs and 1 navigating run of 120 s with 2 MCP clients: 0 busy answers, 0 asked again with success, 0 reached the screen |
| MCP | `node runtime/cli.cjs verify --app apps/turnrow`; `node apps/turnrow/examples/mcp-walkthrough.cjs`; `node apps/turnrow/examples/dataset-demo.cjs` | Verifier 49 checks; walkthrough 83 checks; dataset demo 16 checks |
| Business (App only) | `cd apps/turnrow && node --test tests/business.test.cjs` | 50/50, Node v22.23.5 |

Screenshots do not replace the MCP or business tests; all three run separately.
