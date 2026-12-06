# Turnrow web page: GUI evidence

> **Revision of 2026-12-06.** Everything below, the screenshots, `report.json` and the counts, is the first submission's evidence (package `851a60d`). The page has changed since (real photographs instead of drawn posters, an event top row, Explore filters, order cards, record links, a Picture credits page); the new browser run (package `201abc5`: 148 checks over 95 steps in 14 sequences) is described in the [revision section](../../turnrow-v1.0.0.md#revision-of-2026-12-06) of the validation report, and its screenshots were not committed. Lines below that say the page draws posters, or that it has no photographs, are superseded. The layout comparison with StubHub (Must fix 1–3) is in [its own section below](#layout-comparison-with-stubhub-gui-layout-compare); the final package is `7ef129f` (the layout folder was added in `f44310f`, which replaced `038f88d`, rewritten before any push; the fifth pair, `event-price-breakdown`, was added in `e46e79d` and its README corrected in `7ef129f`, so the package hash changed again), package hash `4eb5129a5a20521804bd650bef603212faac975c86ecb3bb46fe81b4652d1aa8`.

Turnrow's approved plan ([#254](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254), `proposals/environment/turnrow.md` lines 47, 103, 109–121 and 141) includes a business web page on the public Web Host that uses only the 27 Agent tools, with each core workflow laid out like the StubHub or SeatGeek page it follows: "the same information in the same places, read the way a fan using those sites reads it", under Turnrow's own name, colours and type. A track reviewer has since also recorded on #217 that "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)). This index follows [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the implementation identifiers, an evidence index, an ordered sequence per workflow with the action, expected and observed result and a screenshot of each step, and the reference screenshots beside the matching Turnrow screens.

**Reference sources.** The event page, its listings, the checkout order summary and the price breakdown are StubHub's own product screens, captured signed out. The seller delivery, payout and claim pages need a signed-in StubHub or SeatGeek seller account, which the contributor does not have; as proposal line 121 proposes and the approval review on [#254](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254) accepted, the public StubHub and SeatGeek help pages for those steps stand in for them (W2, W3 and W5 below). W6 (price alerts) has no reference: SeatGeek's event page and its tracking alerts answered the capturing browser with a bot check, which was not solved.

**Departures from the capture plan (proposal line 121).** The plan promised full-page captures at 1360×900 and 390×844 by a scripted browser, hand captures of the signed-in screens, and every step of each workflow with its dialogs and empty and refused states. What was captured is 11 single screens: the StubHub product pages at 1360×740 and the help pages at 1360×703, all signed out, taken in the contributor's Chrome through a browser extension; no phone captures; and no signed-in hand captures, since the contributor has no seller account (help pages instead, as accepted) and SeatGeek's bot check blocked its event page. [reference-provenance.txt](reference-provenance.txt) records each capture's URL, date, viewport and browser.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `851a60d050918c5469423d6ff698bc8c8ebd03ff` (tree clean: yes) |
| Package SHA-256 | `8c786aabba3c8392e94b714a6ae08e0e2009b064951564b0cf0c220426fe3215` |
| Host | `runtime/web/server.cjs` of the public runtime at `7a05aa9`, the revision the plan pins (unchanged on `main` at `b4c340d`) |
| Browser | Chromium 141.0.7390.37, driven by Playwright 1.56.1 on Node v22.23.2 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, different from the account's zone, so that a time shown in the browser's zone would be caught |
| Data and clock | The evaluation dataset (`apps/turnrow/data/evaluation/`, fully synthetic), loaded through Infra `env.load_seed` by `apps/turnrow/examples/web.cjs`: Ines Varela's account at the dataset clock, and Owen Pratt's separate account (`examples/task-data/`) in its own run. Incoming events (a sale, a delivery, a claim decision, show changes) and time passing are applied through a separate Infra MCP client; the page never calls Infra. Clock `2026-12-03T09:00:00-08:00`. |
| Runs | `browser-turnrow-ines` (ines, sandbox, clock of its seed), `browser-turnrow-before` (ines, sandbox, clock 2024-12-01T09:00:00-08:00), `browser-turnrow-owen` (owen, sandbox, clock of its seed), `browser-turnrow-read-only` (ines, scenario, clock of its seed); one account instance each, all synthetic |
| Result | PASS: 120 checks over 86 steps in 13 sequences ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/turnrow/tests/browser.cjs --out docs/validation/turnrow/evidence
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Find a show and read its rules | Required (proposal W1; test T01) | StubHub event page ([reference-w1-01](reference-w1-01.jpg), [reference-w4-01](reference-w4-01.jpg)) | [W1](#w1-find-a-show-and-read-its-rules) (5 steps) | Browser test W1: `turnrow.shows.search`, `turnrow.shows.get`, `turnrow.venues.get`, `turnrow.listings.search`; business test T01 | N/A: no App dependencies | N/A | Passed |
| Example 3: tickets never arrived; report a problem | Required (example 3; proposal W5; tests T10 and T11) | StubHub FanProtect help ([reference-w5-01](reference-w5-01.jpg)), the accepted alternative to the signed-in order page (line 121) | [W5](#w5-example-3-tickets-never-arrived-report-a-problem) (5 steps) | Browser test W5: `turnrow.purchases.list`, `turnrow.claims.list`, `turnrow.wallet.list`; business tests T10 and "T11 controls" | N/A: no App dependencies | N/A | Passed |
| Price alerts | Required (proposal W6; tests T12 and T13) | N/A: SeatGeek's event tracking could not be captured (bot check) | [W6](#w6-price-alerts) (6 steps) | Browser test W6: `turnrow.alerts.list`, `turnrow.listings.search`; business tests T12 and "T13 controls" | N/A: no App dependencies | N/A | Passed |
| Sell a pair, edit and delist it | Required (proposal W2; tests T02–T04; the stale-page and lost-response cases) | StubHub fees help and SeatGeek Smart Pricing help ([reference-w2-01](reference-w2-01.jpg), [reference-w2-02](reference-w2-02.jpg)), the accepted alternative to the signed-in sell flow (line 121) | [W2](#w2-sell-a-pair-edit-and-delist-it) (10 steps) | Browser test W2: `turnrow.wallet.list`, `turnrow.fees.preview`, `turnrow.my_listings.list`; business tests T02–T04 | N/A: no App dependencies | N/A | Passed |
| Payments and notices at the dataset clock | Required (proposal W3 Payments page; notices; names, not IDs) | StubHub help on getting paid ([reference-w3-03](reference-w3-03.jpg)) | [W3A](#w3a-payments-and-notices-at-the-dataset-clock) (2 steps) | Browser test: `turnrow.ledger.list`, `turnrow.notices.list` | N/A: no App dependencies | N/A | Passed |
| Example 1: sell the extra pair | Required (example 1; tests T02 and T04) | StubHub fees help ([reference-w2-01](reference-w2-01.jpg)); the signed-in sell flow is not captured (line 121) | [E1](#e1-example-1-sell-the-extra-pair) (4 steps) | Browser test E1: `turnrow.my_listings.list`; business tests T02 and "T02 controls" | N/A: no App dependencies | N/A | Passed |
| Example 2: two seats together before the flight | Required (example 2; tests T08 and T09) | StubHub event page, listings, checkout order summary and price breakdown ([reference-w1-01](reference-w1-01.jpg), [reference-w4-01](reference-w4-01.jpg)–[reference-w4-03](reference-w4-03.jpg)) | [E2](#e2-example-2-two-seats-together-before-the-flight) (8 steps) | Browser test E2: `turnrow.listings.search`, `turnrow.fees.preview`, `turnrow.purchases.list`, `turnrow.claims.list`; business tests T08 and "T08–T09 controls" | N/A: no App dependencies | N/A | Passed |
| A sale: transfer the tickets; cancel another sale | Required (example 1, continued; tests T05–T07) | StubHub and SeatGeek delivery-deadline help ([reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg)) and StubHub help on getting paid ([reference-w3-03](reference-w3-03.jpg)); the signed-in sales pages are not captured (line 121) | [W3](#w3-a-sale-transfer-the-tickets-cancel-another-sale) (9 steps) | Browser test W3: `turnrow.sales.list`, `turnrow.notices.list`; business tests T05 and "T06–T07 controls" | N/A: no App dependencies | N/A | Passed |
| Show changes: postponed, rescheduled, refund | Required (proposal W7; test T14) | StubHub help on postponed, rescheduled or canceled events ([reference-w7-01](reference-w7-01.jpg)), the accepted alternative to the signed-in order pages (line 121) | [W7](#w7-show-changes-postponed-rescheduled-refund) (16 steps) | Browser test W7: `turnrow.shows.get`, `turnrow.sales.list`, `turnrow.purchases.list`, `turnrow.claims.list`, `turnrow.notices.list`, `turnrow.my_listings.list`, `turnrow.alerts.list`; business test T14 | N/A: no App dependencies | N/A | Passed |
| Unknown show, no results and an empty account | Required (not-found and empty states) | N/A: an error or empty state of Turnrow's own | [S3](#s3-unknown-show-no-results-and-an-empty-account) (8 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Owen's account: selling without a payout method | Required (proposal: Owen's account in a separate run; T02 control `no_payout_method`) | N/A: no captured reference | [O1](#o1-owens-account-selling-without-a-payout-method) (2 steps) | Browser test O1: `turnrow.wallet.list`, `turnrow.my_listings.list`; business test "T02 controls" | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only `scenario` policy) | N/A: an error or empty state of Turnrow's own | [S4](#s4-read-only-account-scenario-profile) (5 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Turnrow's own pages | [M1](#m1-small-screen-pass) (6 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |

## Layout comparison with StubHub (`gui-layout-compare`)

Measured with the skill at 1360×900 on both sides, on the revision's page (package commit `701e779`; the folder was added in `f44310f`, and its fifth pair in `e46e79d`/`7ef129f`) in the evaluation dataset. **Pass: average 0.74 over 5 pairs, every pair scored** (pass mark 0.50). Files, commands, versions and what was cleaned and blurred are in [`apps/turnrow/evidence/layout/README.md`](../../../../apps/turnrow/evidence/layout/README.md); the report page with each app screenshot beside the original's and its score is [`apps/turnrow/evidence/layout/report/index.html`](../../../../apps/turnrow/evidence/layout/report/index.html) (it opens from a checkout, because GitHub shows HTML as source). The reference pages are StubHub pages the contributor saved from live sessions (MHTML, kept outside the repository); the five paired pages show one event, Olivia Rodrigo at Intuit Dome, Tue 12 Jan 2027, and two of its listings (Section 22B for the checkout, Section 12B for the price dialog).

| Pair | StubHub page | Turnrow page | Layout |
| --- | --- | --- | ---: |
| `event-listing-selected` | Checkout of one listing: event picture, Order summary, 2 × $535.82, Total price, Price breakdown, FanProtect | Order summary opened above the listings, `#/show/show-sable-coast-1212/2//mkt-sable-coast-1212-102` | 0.81 |
| `event-price-breakdown` | A checkout of another listing of the same event with the "Price Breakdown" dialog open: Tickets 2 × $437.20, Fees 2 × $77.08, Total price $1,029 | The "Price breakdown" dialog opened from the order summary of the same route; the skill reads the page's structure, which a dialog over a dimmed page does not change, so the score equals the checkout pair's and does not measure the dialog; the four pairs with distinct facts average 0.72 (looked at side by side in the report: same parts, same order) | 0.81 |
| `explore-home` | Home page | Explore, `#/explore` | 0.78 |
| `explore-search` | Results for the search "concert" | Concerts filter of Explore, `#/explore//concert` (Turnrow's text search matches titles and performers, not the category, so "concert" finds nothing; the first measure of that address, 0.03, was an empty results page) | 0.70 |
| `event-page` | Event page: map pane left, listings with seat-view pictures right | Sable Coast, `#/show/show-sable-coast-1212`. Flagged by the skill as more alike `event-price-breakdown` (whose facts equal `event-listing-selected`'s); looked at side by side, it is the same kind of page. The saved page's map was empty and the page is window-high, which moves the content-start, content-width and picture-share rows; the rest agrees (two columns, list rows 87–89%) | 0.58 |

Worst rows are named under each pair in the layout README. The screenshots in the sequences below are those of the first submission; the layout report's pictures are of the revision's page.

### N/A: no original page to compare (not measured)

| Turnrow page or step | Reason |
| --- | --- |
| Payment step | `checkout-payment` (StubHub's card form) was saved, but no Turnrow page matches it: Turnrow has no card entry. Not paired; `event-price-breakdown-payment` was not opened and is unused. |
| "How many tickets?" dialog | N/A (not collected): no capture exists |
| Explore with category, city and dates applied | N/A (not collected): no capture of a filtered StubHub search exists |
| Sell form and "List tickets"; My tickets; My listings; Sales and a single sale, Transfer tickets; Payments | Seller side: needs a signed-in seller account with tickets, a real sale or real payouts. StubHub's and SeatGeek's help articles (`reference-w2-01`, `reference-w2-02`, `reference-w3-01` to `reference-w3-03`) are recorded as substitutes, not pages: N/A for the layout measurement |
| Purchases and a single purchase; Guarantee claims and "Report a problem" | Needs a signed-in buyer with a real order. `reference-w5-01` (FanProtect help) is a substitute, N/A |
| Price alerts and "Set price alert" | SeatGeek returned a bot check; StubHub's alert pages need an account |
| Notices | Signed-in notification list |
| Event page of a cancelled, postponed or rescheduled show | Not reliably public; `reference-w7-01` (help) is a substitute, N/A |
| Picture credits page; empty states, Not found, read-only run, small-screen pass (390×844) | Turnrow's own pages and checks; no original page, no mobile references collected |

## Reference product

Two products a fan uses for these jobs: [StubHub](https://www.stubhub.com/) for the event page, listings, checkout and the seller side, and [SeatGeek](https://seatgeek.com/) for automatic repricing and seller deadlines. They are workflow comparisons, not designs to copy: Turnrow keeps its own name, mark, colours and synthetic data, and shows no StubHub or SeatGeek logo. Where each capture came from is in [reference-provenance.txt](reference-provenance.txt).

| Core workflow | Reference page | Source | Turnrow screens to compare |
| --- | --- | --- | --- |
| W1 Shows and rules; W4 quantity | [reference-w1-01](reference-w1-01.jpg): StubHub event page: header with teams, date and time and venue; seat map with prices by section; "How many tickets?" | Product page, signed out | [w1-03](w1-03.png) (header above the tickets, map with prices), [e2-01](e2-01.png) ("How many tickets?") |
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

Compare [reference-w1-01](reference-w1-01.jpg) with step 3: the event header sits above the tickets, the section map on the left carries each section's lowest all-in price, and the tickets are on the right. Compare [reference-w4-01](reference-w4-01.jpg) with step 5.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Explore. | Upcoming shows by date, each with a drawn poster, venue, status and the lowest all-in price; past shows folded below. | 6 upcoming shows (66 in all); Sable Coast card: Sable Coast — Sat, Dec 12, 2026 · 8:00 PM PST — Wexley Pavilion · Port Ellery — On sale — From $56.26 all-in | [w1-01](w1-01.png) |
| 2 | Type "Saltjacks" in the search box and press Enter. | The Saltjacks games matching the words, upcoming first. | Results for “Saltjacks”: 1 upcoming event · 41 past events | [w1-02](w1-02.png) |
| 3 | Click the Sable Coast card from Explore. | The event header (title, local date and time, venue, status) sits above the tickets; the rules panel shows the cap, cutoff, delivery and reschedule refunds. | Sat, Dec 12, 2026 · 8:00 PM PST · Wexley Pavilion · Port Ellery · cap: 120% of face value (Port Ellery rule) · cutoff: 24 hours before the start (Dec 11, 2026, 8:00 PM PST) | [w1-03](w1-03.png) |
| 4 | Open "Seating plan" below the rules. | The venue's sections and rows as a list. | 18 sections; first: Section 101 · Lower bowl · Rows A–P · 480 seats | [w1-04](w1-04.png) |
| 5 | Click section 104 on the chips under the section map. | The map outlines 104 and the ticket list keeps only Section 104, cheapest first. | 4 listings for 2 tickets in Section 104, cheapest first; first: Section 104 — Row M · Seats 2–3 — 2 tickets together — Any split — Mobile transfer · delivered by Dec 4, 2026, 9:00 AM PST — $116.74 — incl. fees | [w1-05](w1-05.png) |

### W5. Example 3: tickets never arrived; report a problem

Step 4 applies the example `claim.decision` (`examples/events.json`) through Infra.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the Purchases tab. | The Glass Orchard purchase reads "Late: not delivered" with its deadline in the account zone. | The Glass Orchard — Fri, Dec 4, 2026 · 7:30 PM PST · bought Nov 20, 2026, 9:14 PM PST — Late: not delivered — Seats	Orchestra · Row G · Seats 4–5 · together · from Market seller 2264 — Paid	Tickets $178.00 + Service fees $26.36 = $204.36 — Delivery	Due by Dec 2, 2026, 6:00 PM PST — Report a problem | [w5-01](w5-01.png) |
| 2 | Click "Report a problem" on it. | A form: what went wrong, the remedy, a note. | Report a problem — The Glass Orchard · Orchestra · Row G · Seats 4–5. The Turnrow guarantee covers tickets that do not arrive or do not work. — What went wrong? — My tickets never arrived — After the delivery deadline (Dec 2, 2026, 6:00 PM PST). — Some tickets do not work — Choose the seats below. — What would you like? — Replacement seats — Comparable seats at no charge. — A refund — The all-in price of those seats back to your card. — Anything else we should know? — Cancel — Send to the guarantee team | [w5-02](w5-02.png) |
| 3 | Keep "My tickets never arrived", choose "Replacement seats", write a note and click "Send to the guarantee team". | One open not_delivered claim asking for replacement seats. | Status "Claim sent. The guarantee team decides it and Turnrow tells you in Notices."; MCP claims.list: open not_delivered, replacement | [w5-03](w5-03.png) |
| 4 | The guarantee team decides the claim (Infra applies glass-orchard-claim-decision, 14:00); click the Claims tab. | The claim reads "Replaced" with the replacement seats and the decision note. | The Glass Orchard — Filed Dec 3, 2026, 9:00 AM PST — Replaced — Problem	Tickets never arrived · Orchestra · Row G · Seats 4–5 — You asked for	Replacement seats — Your note	Nothing arrived and the transfer was due Wednesday evening. Two seats together for Friday would be best. — Decision	Replacement seats: Orchestra · Row C · Seats 11–12 · Dec 3, 2026, 2:00 PM PST · “The seller did not transfer. Comparable seats in Row C were issued.” | [w5-04](w5-04.png) |
| 5 | Click the My tickets tab. | The two replacement seats are in the wallet, marked as a Turnrow guarantee replacement. | ORCH-C-11: Orchestra · Row C · Seat 11 In your wallet Turnrow guarantee replacement $72.00 $102.18 \| ORCH-C-12: Orchestra · Row C · Seat 12 In your wallet Turnrow guarantee replacement $72.00 $102.18 | [w5-05](w5-05.png) |

### W6. Price alerts

Step 1 is T13's `already_true` control: a listing already fits, so the dialog shows it and no alert is saved. In step 2 the expiry is typed with the browser in Asia/Kolkata, and Turnrow stores it at −08:00.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open The Glass Orchard (Friday) and click "Set price alert"; ask for 2 tickets up to $60.00 each in any section and click "Save alert". | A listing already fits: the dialog shows it and no alert is saved. | Dialog: A listing already matches this alert, so no alert was saved. — Balcony — Row G · Seats 2–3 — 2 tickets together — All together — Instant download · delivered by Dec 4, 2026, 2:00 PM PST — $56.26 — incl. fees | [w6-01](w6-01.png) |
| 2 | Click "Cancel"; open the Saltjacks v Harlow Bend Ferrymen game, click "Set price alert", ask for 2 seats together up to $45.00 each, stop watching on 15 Dec 2026 at 6:00 PM, and save. | The alert is saved, stopping at 6:00 PM Pacific time as typed, whatever the browser's zone. | MCP alerts.list: active, 2 at $45.00, expires_at 2026-12-15T18:00:00-08:00 | [w6-02](w6-02.png) |
| 3 | Click the Price alerts tab, then "Edit" on the new alert; change the maximum to $48.00 and save. | The alert now watches for $48.00. | Port Ellery Saltjacks v Harlow Bend Ferrymen — Sat, Dec 19, 2026 · set Dec 3, 2026, 2:00 PM PST — Watching — 2 tickets together at or under $48.00 each all-in in any section · stops Dec 15, 2026, 6:00 PM PST — Edit — Delete | [w6-03](w6-03.png) |
| 4 | Click "Delete" on it, then "Keep watching". | Nothing changes. | Dialog "Delete this alert? — Turnrow stops watching Port Ellery Saltjacks v Harlow Bend Ferrymen for you. — Keep watching — Delete"; status "The alert stays on." | [w6-04](w6-04.png) |
| 5 | Click "Delete" again, then "Delete" in the dialog. | The alert is deleted. | MCP: deleted; card: Port Ellery Saltjacks v Harlow Bend Ferrymen — Sat, Dec 19, 2026 · set Dec 3, 2026, 2:00 PM PST — Deleted — 2 tickets together at or under $48.00 each all-in in any section · stops Dec 15, 2026, 6:00 PM PST | [w6-05](w6-05.png) |
| 6 | Look at the triggered Winter Program alert on the same page. | It names the listing that triggered it, with its seats and all-in price. | Winter Program — Fri, Dec 18, 2026 · set Nov 13, 2026, 8:59 AM PST — Found tickets — 2 tickets together at or under $18.00 each all-in in any section · stops Dec 18, 2026, 3:30 PM PST — Found Nov 26, 2026, 1:40 PM PST: Balcony · Row C · Seats 28–29 at $15.94 each all-in · View tickets | [w6-06](w6-06.png) |

### W2. Sell a pair, edit and delist it

Steps 4 and 5 are the lost response: the test drops the response to the first edit after Turnrow commits it, and the retry resends the same request ID. Step 6 is the independent update, by a separate Agent MCP session on the same run; the delist in step 7 is refused as stale, and step 8 is Refresh.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Winter Program and click "Sell your tickets". | The sell flow: which tickets, split, delivery, price with the payout, end date. | Which tickets? / How can buyers split them? / Delivery / Price per ticket / When should the listing end? | [w2-01](w2-01.png) |
| 2 | Tick both seats, keep "Sell all seats together", type $60.00 as the price. | Beside the price: the payout after the 10% fee, from turnrow.fees.preview. | You receive $108.00 for 2 tickets ($54.00 each after the $12.00 seller fee). — You paid $41.00 per ticket. | [w2-02](w2-02.png) |
| 3 | Click "List tickets". | One listing at $60.00; the page moves to My listings. | Status "Listed Mezzanine · Row D · Seats 14–15 at $60.00 each."; MCP: active at $60.00 | [w2-03](w2-03.png) |
| 4 | Click "Edit", change the price to $58.00 and click "Save changes"; the response is lost after Turnrow commits it. | The dialog stays open and says the connection dropped and a retry cannot apply twice. | Status "The connection dropped before Turnrow answered. Try again: the same request is resent, so it cannot be applied twice."; MCP price $58.00, 1 price entries | [w2-04](w2-04.png) |
| 5 | Click "Save changes" again. | The same request is resent; Turnrow returns the stored result; one change exists. | Request IDs web-afdd6209-7ee4-4560-8639-c903e3f48611 = web-afdd6209-7ee4-4560-8639-c903e3f48611; MCP price history $58.00 | [w2-05](w2-05.png) |
| 6 | A separate Agent MCP session reprices the listing to $57.00 while the page is open. | The open page does not change by itself. | MCP listings.update: committed; the page still shows $58.00 per ticket · you receive $52.20 each | (no visible change) |
| 7 | On the open page click "Delist", then "Delist" in the dialog. | Turnrow refuses the stale page; nothing is delisted. | Status "Something changed since this page was loaded (in another window, by your assistant or by the market). Refresh, then try again." | [w2-07](w2-07.png) |
| 8 | Click "Refresh". | The page shows the $57.00 price set elsewhere. | $57.00 per ticket · you receive $51.30 each | [w2-08](w2-08.png) |
| 9 | Click "Delist", then "Keep it listed". | Nothing changes. | Dialog "Take this listing down? — Mezzanine · Row D · Seats 14–15 for Winter Program come off sale and go back to your wallet. — Keep it listed — Delist" | [w2-09](w2-09.png) |
| 10 | Click "Delist", then "Delist" in the dialog. | The listing is delisted and the seats return to the wallet. | MCP: delisted, delisted_at 2026-12-03T14:00:00-08:00; card: Delisted | [w2-10](w2-10.png) |

### W3A. Payments and notices at the dataset clock

Stored notice and payment texts name records by ID; the page names the records instead.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the Payments tab. | Payouts with their fees, pay date and status, then card activity by date; records named, never by ID. | 30 payouts, 17 card entries; first payout: Port Ellery Saltjacks v Marrow Point Rovers, Section 214 Row J seats 5 and 6 · sold Oct 26, 2026, 5:43 PM PDT	$57.60	Paid	Nov 3, 2026, 5:00 PM PST	$64.00 − $6.40 seller fee | [w3a-01](w3a-01.png) |
| 2 | Click the Notices tab. | Every notice, newest first, with its time in the account zone and records named; the Saltjacks storm reschedule shows its new time. | 66 notices; ! Event change · Apr 22, 2025, 4:00 PM PDT Port Ellery Saltjacks v Marrow Point Rovers is rescheduled to Apr 24, 2025, 7:30 PM PDT to 10:30 PM PDT; your tickets stay valid for the new date. Open | [w3a-02](w3a-02.png) |

### E1. Example 1: sell the extra pair

Step 1 moves the clock through Infra `env.advance_time`. In step 3 Thursday 6:30 PM is typed with the browser in Asia/Kolkata, and Turnrow stores `2026-12-10T18:30:00-08:00`; step 4 reads it back in the edit form.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | The clock moves to Monday 7 December 12:20 (Infra env.advance_time); open Sable Coast and click "Sell your tickets". | The four Section 104 tickets, each with face value, what Ines paid and the $102.00 resale cap. | Seat 7 Face $85.00 · you paid $96.50 · resale up to $102.00 \| Seat 8 Face $85.00 · you paid $96.50 · resale up to $102.00 \| Seat 9 Face $85.00 · you paid $96.50 · resale up to $102.00 \| Seat 10 Face $85.00 · you paid $96.50 · resale up to $102.00 | [e1-01](e1-01.png) |
| 2 | Tick seats 9 and 10, keep "Sell all seats together" and mobile transfer, type $103.00 and click "List tickets". | The preview flags the cap, and Turnrow refuses the price; nothing is listed. | Preview: You receive $185.40 for 2 tickets ($92.70 each after the $20.60 seller fee). — You paid $96.50 per ticket: this payout is below what you paid. — The cap for this section is $102.00 per ticket. — That price is above the city's resale cap for this section. Status "That price is above the city's resale cap for this section." | [e1-02](e1-02.png) |
| 3 | Change the price to $102.00, set "Take it down on" to Thursday 10 December, 6:30 PM, and click "List tickets". | The payout is $183.60, below what Ines paid; one all-together listing expiring Thursday 6:30 PM Pacific. | Preview: You receive $183.60 for 2 tickets ($91.80 each after the $20.40 seller fee). — You paid $96.50 per ticket: this payout is below what you paid. — The cap for this section is $102.00 per ticket. — MCP: active 104-F-9, 104-F-10 at $102.00, expires_at 2026-12-10T18:30:00-08:00 | [e1-03](e1-03.png) |
| 4 | Click "Edit" on the new listing, look at "Take it down on", then click "Cancel". | The field holds Thursday 10 December, 6:30 PM: the stored time as Pacific wall time, not the browser's. | Field value 2026-12-10T18:30 for expires_at 2026-12-10T18:30:00-08:00 | (no visible change) |

### E2. Example 2: two seats together before the flight

Compare [reference-w1-01](reference-w1-01.jpg) with step 1 ("How many tickets?"), [reference-w4-01](reference-w4-01.jpg) with steps 2 and 3, [reference-w4-02](reference-w4-02.jpg) with step 4 (the order summary) and [reference-w4-03](reference-w4-03.jpg) with step 5 (the price breakdown). Ines flies on the 16th, so in step 3 she sorts by soonest delivery: 42 side-by-side pairs cost $75.00 or less each, and only 124 B is delivered before then.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | The clock moves to Tuesday 8 December 20:10; open the Saltjacks v Harlow Bend Ferrymen game and click "2 tickets" above the listings. | "How many tickets?" offers 1 to 6, with 2 marked. | How many tickets? — Prices and seats below are for this many tickets. — 1 — 2 — 3 — 4 — 5 — 6 — Cancel (behind it: 89 listings for 2 tickets, cheapest first; MCP listings.search for 2: 89) | [e2-01](e2-01.png) |
| 2 | Choose 2, then "Up to $75.00 each", and tick "Seats together". | Only side-by-side pairs at $75.00 all-in or less, cheapest first, each with its delivery date. | 42 listings for 2 tickets, cheapest first; first three: Section 211 Row M · Seats 13–14 2 tickets together Any split Mobile transfer · delivered by Dec 18, 2026, 12:00 PM PST $52.90 incl. fees \| Section 213 Row M · Seats 31–32 2 tickets together Any split Mobile transfer · delivered by Dec 18, 2026, 12:00 PM PST $54.02 incl. fees \| Section 215 Row L · Seats 35–36 2 tickets together Pairs only Mobile transfer · delivered by Dec 18, 2026, 12:00 PM PST $56.26 incl. fees | [e2-02](e2-02.png) |
| 3 | Ines flies out on the 16th, so she sorts by "Soonest delivery". | The pair delivered first, Section 124 · Row B by 15 December, heads the list; every other fitting pair arrives later. | 42 listings for 2 tickets, soonest delivery first; first: Section 124 — Row B · Seats 14–15 — 2 tickets together — Any split — Mobile transfer · delivered by Dec 15, 2026, 12:00 PM PST — $74.18 — incl. fees; second: Section 211 Row M · Seats 13–14 2 tickets together Any split Mobile transfer · delivered by Dec 18, 2026, 12:00 PM PST $52.90 incl. fees | [e2-03](e2-03.png) |
| 4 | Click Section 124 · Row B, the pair delivered by 15 December (before the flight). | The checkout panel: price, fees, total, delivery date and a maximum total. | Section 124 · Row B · Seats 14–15 — 2 tickets · Seated together · sold by another fan — Order summary — Tickets — 2 × $74.18 — Total price — $148.36 — Price breakdown — Mobile transfer · the seller must deliver by Dec 15, 2026, 12:00 PM PST — Maximum total I will pay — If the price rises before you buy, Turnrow charges nothing and tells you the new total. — Buy 2 tickets for $148.36 — Turnrow guarantee. Every order is covered: valid tickets delivered on time, or comparable seats or your money back. | [e2-04](e2-04.png) |
| 5 | Click "Price breakdown" in the order summary. | A dialog splits the total into tickets and fees, as listings.search prices them. | Price breakdown — Tickets — 2 × $64.00 — Fees — 2 × $10.18 — Total price — $148.36 — Fees are Turnrow's service fee: 12% of the ticket price plus $2.50 per ticket. — Close | [e2-05](e2-05.png) |
| 6 | Click "Close", type a maximum total $1.00 below the shown total and click "Buy". | Turnrow refuses: the total is above the maximum; nothing is charged. | Status "The total is now $148.36, above your maximum. Nothing was charged." | [e2-06](e2-06.png) |
| 7 | Set the maximum total to the shown total and click "Buy". | One purchase of the pair; the page moves to Purchases. | Status "Bought 2 tickets for $148.36. Delivery is due by Dec 15, 2026, 12:00 PM PST."; MCP: awaiting_delivery, $148.36, deliver_by 2026-12-15T12:00:00-08:00 | [e2-07](e2-07.png) |
| 8 | Click "Report a problem" on it, keep "My tickets never arrived" and send it. | Turnrow refuses: the delivery deadline has not passed. | Dialog: The delivery deadline has not passed yet. You can report missing tickets once it has. | [e2-08](e2-08.png) |

### W3. A sale: transfer the tickets; cancel another sale

Step 1 applies the example `sale.create` through Infra. Step 5 is set-up: a separate Agent session lists the other pair and Infra applies a `sale.create` for it.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | A buyer takes the Sable Coast pair on Wednesday at 15:00 (Infra applies sable-coast-sale-7710); the clock moves to 19:05; click the Notices tab. | The sale notice comes first, with the transfer deadline and pay date in the account zone. | $ — Your tickets sold · Dec 9, 2026, 3:00 PM PST — Market buyer 7710 bought 2 tickets for Sable Coast (Section 104 Row F seats 9 and 10) at $102.00 each. Transfer them to buyer7710@market.turnrow.example by Dec 10, 2026, 3:00 PM PST. Your payout is $183.60 after the $20.40 seller fee, paid on Dec 15, 2026, 11:00 PM PST. — Open | [w3-01](w3-01.png) |
| 2 | Click the Sales tab. | The sale, newest first: seats, buyer, price, the delivery deadline and the payout after the fee. | Sable Coast — Sat, Dec 12, 2026 · 8:00 PM PST · sold Dec 9, 2026, 3:00 PM PST — Transfer the tickets — Seats	Section 104 · Row F · Seats 9–10 — Buyer	Market buyer 7710 · transfer to buyer7710@market.turnrow.example — Price	2 tickets × $102.00 = $204.00 — Deliver by	Dec 10, 2026, 3:00 PM PST — Payout	$183.60 after the $20.40 seller fee · pending, paid on Dec 15, 2026, 11:00 PM PST — Transfer tickets — Cancel sale | [w3-02](w3-02.png) |
| 3 | Click "Transfer tickets", type theo@example.com and click "Transfer". | Turnrow refuses: that is not the buyer's address; the dialog stays open. | Dialog: That is not the buyer's transfer address. Transfer to the address shown on the sale. | [w3-03](w3-03.png) |
| 4 | Replace the address with the buyer's, buyer7710@market.turnrow.example, and click "Transfer". | Delivered before Thursday 15:00; the payout is pending until 15 December. | Sable Coast — Sat, Dec 12, 2026 · 8:00 PM PST · sold Dec 9, 2026, 3:00 PM PST — Delivered — Seats	Section 104 · Row F · Seats 9–10 — Buyer	Market buyer 7710 · transfer to buyer7710@market.turnrow.example — Price	2 tickets × $102.00 = $204.00 — Deliver by	Dec 10, 2026, 3:00 PM PST · delivered Dec 9, 2026, 7:05 PM PST — Payout	$183.60 after the $20.40 seller fee · pending, paid on Dec 15, 2026, 11:00 PM PST | [w3-04](w3-04.png) |
| 5 | Setup: the separate Agent session lists the other Sable Coast pair (seats 7–8) at $100.00 and a buyer takes it (Infra sale.create); click "Refresh". | A second sale awaiting transfer. | Sable Coast — Sat, Dec 12, 2026 · 8:00 PM PST · sold Dec 9, 2026, 7:30 PM PST — Transfer the tickets — Seats	Section 104 · Row F · Seats 7–8 — Buyer	Market buyer 8120 · transfer to buyer8120@market.turnrow.example — Price	2 tickets × $100.00 = $200.00 — Deliver by	Dec 10, 2026, 7:30 PM PST — Payout	$180.00 after the $20.00 seller fee · pending, paid on Dec 15, 2026, 11:00 PM PST — Transfer tickets — Cancel sale | (no visible change) |
| 6 | Click "Cancel sale" on it. | The dialog states the 40% penalty in dollars and the card it is charged to. | Cancel this sale? — Cancelling charges a penalty of $80.00 (40% of the $200.00 subtotal) to Visa ending 4417. — The tickets return to your wallet and the buyer is refunded. — Keep the sale — Cancel sale and pay $80.00 | [w3-06](w3-06.png) |
| 7 | Click "Keep the sale". | Nothing changes. | Status "The sale stands. Transfer the tickets by Dec 10, 2026, 7:30 PM PST." | [w3-07](w3-07.png) |
| 8 | Click "Cancel sale" again, then "Cancel sale and pay $80.00". | The sale is cancelled with the penalty; the seats return to the wallet. | Sable Coast — Sat, Dec 12, 2026 · 8:00 PM PST · sold Dec 9, 2026, 7:30 PM PST — Cancelled by you — Seats	Section 104 · Row F · Seats 7–8 — Buyer	Market buyer 8120 · transfer to buyer8120@market.turnrow.example — Price	2 tickets × $100.00 = $200.00 — Deliver by	Dec 10, 2026, 7:30 PM PST — Payout	$180.00 after the $20.00 seller fee · cancelled — Penalty	$80.00 charged to Visa ending 4417 | [w3-08](w3-08.png) |
| 9 | Click the Payments tab. | The pending $183.60 payout with its fee and pay date, and the $80.00 penalty named by its sale, not an ID. | Payout: Sable Coast, Section 104 Row F seats 9 and 10 · sold Dec 9, 2026, 3:00 PM PST $183.60 Pending Dec 15, 2026, 11:00 PM PST $204.00 − $20.40 seller fee \| Penalty: Dec 9, 2026, 7:30 PM PST	Penalty: Penalty for cancelling the sale of Section 104 · Row F · Seats 7–8 (Sable Coast, Section 104 Row F seats 7 and 8): 40% of the $200.00 subtotal	−$80.00 | [w3-09](w3-09.png) |

### W7. Show changes: postponed, rescheduled, refund

Every show change is an Infra `show.change` event. The reschedule in step 7 is sent with UTC times (`2026-12-21T03:30:00Z`); the banner, the notice and the purchase card show it in Pacific time. Steps 10–16 cancel Sable Coast while Ines has a listing, an alert and a sale for it; the notice is stored with their IDs and shown with their names.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Sable Coast is postponed (Infra applies sable-coast-postponed, Thursday 10 December 16:30); open its page. | A banner on the show page; the original time is kept; listings are paused. | This event is postponed. It was planned for Dec 12, 2026, 8:00 PM PST. Your listings are paused and payouts are on hold until a new date is set; your tickets stay valid. | [w7-01](w7-01.png) |
| 2 | Click the Sales tab. | The delivered sale's payout is on hold until a new date. | Sable Coast — Date to be announced · sold Dec 9, 2026, 3:00 PM PST — Delivered — Event postponed: the payout is on hold until a new date is set. — Seats	Section 104 · Row F · Seats 9–10 — Buyer	Market buyer 7710 · transfer to buyer7710@market.turnrow.example — Price	2 tickets × $102.00 = $204.00 — Deliver by	Dec 10, 2026, 3:00 PM PST · delivered Dec 9, 2026, 7:05 PM PST — Payout	$183.60 after the $20.40 seller fee · on hold until the event has a new date | [w7-02](w7-02.png) |
| 3 | Sable Coast gets a new date (Infra applies sable-coast-rescheduled, Friday 11 December 11:00); open its page. | The banner gives the new date and the original one. | This event moved to Dec 26, 2026, 8:00 PM PST (originally Dec 12, 2026, 8:00 PM PST). Your tickets stay valid for the new date. | [w7-03](w7-03.png) |
| 4 | The 124 B pair arrived at 10:25 (Infra applied saltjacks-124b-delivery). On Purchases, click "Report a problem", choose "Some tickets do not work", tick seat 14, "Replacement seats", a note, and send. | An open invalid_tickets claim for that seat. | MCP: open invalid_tickets 124-B-14 | [w7-04](w7-04.png) |
| 5 | Click the Claims tab, "Withdraw claim" on it, then "Keep the claim". | Nothing changes. | Port Ellery Saltjacks v Harlow Bend Ferrymen — Filed Dec 11, 2026, 11:00 AM PST — Open — Problem	Tickets do not work · Section 124 · Row B · Seat 14 — You asked for	Replacement seats — Your note	Seat 14 shows as already scanned in the team app. — Claims close	Dec 22, 2026, 6:00 PM PST — Withdraw claim | [w7-05](w7-05.png) |
| 6 | Click "Withdraw claim" again, then "Withdraw". | The claim is withdrawn. | Port Ellery Saltjacks v Harlow Bend Ferrymen — Filed Dec 11, 2026, 11:00 AM PST — Withdrawn — Problem	Tickets do not work · Section 124 · Row B · Seat 14 — You asked for	Replacement seats — Your note	Seat 14 shows as already scanned in the team app. | [w7-06](w7-06.png) |
| 7 | The Saltjacks game moves (an Infra show.change at 12:00 whose new times are written in UTC, "2026-12-21T03:30:00Z"); open the game. | The banner gives the new time in Pacific time (Sunday 20 December, 7:30 PM PST), not as written. | This event moved to Dec 20, 2026, 7:30 PM PST (originally Dec 19, 2026, 3:00 PM PST). Your tickets stay valid for the new date. Purchases made before the change can be refunded until Dec 25, 2026, 12:00 PM PST. | [w7-07](w7-07.png) |
| 8 | Click the Notices tab. | The change notice gives the new time in Pacific time, not the "03:30" it quotes from the event. | ! — Event change · Dec 11, 2026, 12:00 PM PST — Port Ellery Saltjacks v Harlow Bend Ferrymen is rescheduled to Dec 20, 2026, 7:30 PM PST to 10:30 PM PST; your tickets stay valid for the new date. Purchases can be refunded until Dec 25, 2026, 12:00 PM PST: your purchase of Section 124 · Row B · Seats 14–15. — Open (stored text: "Port Ellery Saltjacks v Harlow Bend Ferrymen is rescheduled to 2026-12-21 03:30-06:30; your tickets stay valid for the new date. Purchases can be refunded until 2026-12-25 12:00: pur-1300de9f4e83.") | [w7-08](w7-08.png) |
| 9 | Click the Purchases tab, then "Refund" on the 124 B pair and "Refund" in the dialog. | The purchase made before the change is refunded in full inside the window. | Window: refundable until Dec 25, 2026, 12:00 PM PST ; MCP: refunded $148.36 | [w7-09](w7-09.png) |
| 10 | Setup: the separate Agent session lists the other Sable Coast pair (seats 7–8) at $100.00 and sets a price alert on Sable Coast; click "Refresh". | A new listing and alert for Sable Coast. | MCP: listing active at $100.00; alert active | (no visible change) |
| 11 | Sable Coast is cancelled (an Infra show.change at 13:00); open its page. | A cancellation banner; no selling or alerts. | This event is cancelled. Listings are closed, purchases are refunded to your card, and unpaid sales are cancelled with no fees. | [w7-11](w7-11.png) |
| 12 | Click the Notices tab. | The cancellation notice names the closed listing, the cancelled sale and the closed alert by what they are; it quotes no ID. | ! Event change · Dec 11, 2026, 1:00 PM PST Sable Coast is cancelled. Listings closed: your listing of Section 104 · Row F · Seats 7–8. Tickets void: Section 104 Row F seats 7 and 8 (the issuer refunds primary tickets outside Turnrow). The sale of Section 104 · Row F · Seats 9–10 cancelled; its $183.60 payout is cancelled, with no fee or penalty. Your price alert for Sable Coast closed. Open (stored: "Sable Coast is cancelled. Listings closed: lst-409ddcdf5cc6. Tickets void: Section 104 Row F seats 7 and 8 (the issuer refunds primary tickets outside Turnrow). Sale sale-sc-7710 cancelled; its $183.60 payout is cancelled, with no fee or penalty. Alert alt-fd5332650a7b closed.") | [w7-12](w7-12.png) |
| 13 | Click the My listings tab. | The seats 7–8 listing is closed, with the cancellation banner. | Sable Coast — Sat, Dec 26, 2026 · 8:00 PM PST — Closed — Event cancelled: this listing is closed. — Seats	Section 104 · Row F · Seats 7–8 — Price	$100.00 per ticket · you receive $90.00 each · cap $102.00 — Split	Sell all seats together — Delivery	Mobile transfer · in hand Dec 11, 2026, 12:00 PM PST — Ends	When it sells or listings close — Listed	Dec 11, 2026, 12:00 PM PST | [w7-13](w7-13.png) |
| 14 | Click the Sales tab. | The delivered sale is cancelled with the show, with the cancellation banner. | MCP: cancelled_show, payout cancelled — Sable Coast — Sat, Dec 26, 2026 · 8:00 PM PST · sold Dec 9, 2026, 3:00 PM PST — Event cancelled — Event cancelled: the sale and its payout are cancelled, with no fee. — Seats	Section 104 · Row F · Seats 9–10 — Buyer	Market buyer 7710 · transfer to buyer7710@market.turnrow.example — Price	2 tickets × $102.00 = $204.00 — Deliver by	Dec 10, 2026, 3:00 PM PST · delivered Dec 9, 2026, 7:05 PM PST — Payout	$183.60 after the $20.40 seller fee · cancelled | [w7-14](w7-14.png) |
| 15 | Click the Price alerts tab. | The Sable Coast alert reads closed. | Sable Coast — Sat, Dec 26, 2026 · set Dec 11, 2026, 12:00 PM PST — Closed: event cancelled — 2 tickets together at or under $40.00 each all-in in any section | [w7-15](w7-15.png) |
| 16 | Click the Payments tab. | The Sable Coast payouts read cancelled; every row names its sale. | Sable Coast, Section 104 Row F seats 9 and 10 · sold Dec 9, 2026, 3:00 PM PST $183.60 Cancelled — $204.00 − $20.40 seller fee | [w7-16](w7-16.png) |

### S3. Unknown show, no results and an empty account

Steps 3–8 use a run at 2024-12-01, a year before the account's first record.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a show that does not exist (#/show/show-nope). | A not-found message. | Not found — Turnrow has no such event or record. It may not be announced yet. — Explore events | [s3-01](s3-01.png) |
| 2 | Search for "zzqx". | No events found. | No upcoming events — Nothing coming up matches “zzqx”. | [s3-02](s3-02.png) |
| 3 | The same account a year before its first record (a run at 1 December 2024): open explore. | An empty-state message saying what will appear there. | No upcoming events — There are no upcoming events yet. | [s3-03](s3-03.png) |
| 4 | The same account a year before its first record (a run at 1 December 2024): open wallet. | An empty-state message saying what will appear there. | No upcoming tickets — Tickets you import or buy on Turnrow appear here. — Explore events | (no visible change) |
| 5 | The same account a year before its first record (a run at 1 December 2024): open sales. | An empty-state message saying what will appear there. | No sales yet — When a buyer takes your listed tickets, the sale appears here with its transfer deadline. | [s3-05](s3-05.png) |
| 6 | The same account a year before its first record (a run at 1 December 2024): open purchases. | An empty-state message saying what will appear there. | No purchases yet — Tickets you buy from other fans appear here with their delivery deadline. — Explore events | (no visible change) |
| 7 | The same account a year before its first record (a run at 1 December 2024): open alerts. | An empty-state message saying what will appear there. | No price alerts — Open an event and choose “Set price alert”. — Explore events | (no visible change) |
| 8 | The same account a year before its first record (a run at 1 December 2024): open notices. | An empty-state message saying what will appear there. | No notices — Turnrow writes here when your tickets sell, tickets you bought arrive, a claim is decided, an event changes or a price alert finds seats. | (no visible change) |

### O1. Owen's account: selling without a payout method

The run holds `examples/task-data/`: Owen Pratt, with no payout method on file.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Owen opens My tickets. | His two Mezzanine tickets; the header says no payout method is on file. | Owen Pratt — Harlow Bend · card Mastercard ending 9031 · payouts none on file — Mezzanine · Row B · Seat 7 In your wallet Orrin Hall Box Office $36.00 $39.50 \| Mezzanine · Row B · Seat 8 In your wallet Orrin Hall Box Office $36.00 $39.50 | [o1-01](o1-01.png) |
| 2 | He clicks "Sell", ticks both seats, types $60.00 and clicks "List tickets". | Turnrow refuses: no payout method; nothing is listed. | Beside the button: "Add a payout method before listing: this account has none on file."; status "Add a payout method before listing: this account has none on file." | [o1-02](o1-02.png) |

### S4. Read-only account (scenario profile)

The dataset's `scenario` profile allows the 15 read tools only. Step 5 sends a write directly to the Host, which refuses it with HTTP 403.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run whose policy allows reads only, open Winter Program, with tickets in the wallet. | The read-only note shows and no write control does. | Read-only access: this run can browse Turnrow, but selling, buying and other changes are turned off. (0 write controls) | [s4-01](s4-01.png) |
| 2 | In a run whose policy allows reads only, open Purchases. | The read-only note shows and no write control does. | Read-only access: this run can browse Turnrow, but selling, buying and other changes are turned off. (0 write controls) | [s4-02](s4-02.png) |
| 3 | In a run whose policy allows reads only, open Price alerts. | The read-only note shows and no write control does. | Read-only access: this run can browse Turnrow, but selling, buying and other changes are turned off. (0 write controls) | [s4-03](s4-03.png) |
| 4 | Go back to Winter Program and pick the first listing. | The checkout panel shows the price and total without a Buy button. | Balcony · Row C · Seats 28–29 — 2 tickets · Seated together · sold by another fan — Order summary — Tickets — 2 × $15.94 — Total price — $31.88 — Price breakdown — Mobile transfer · the seller must deliver by Dec 4, 2026, 9:00 AM PST — Turnrow guarantee. Every order is covered: valid tickets delivered on time, or comparable seats or your money back. | [s4-04](s4-04.png) |
| 5 | Send an alert directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP alerts.list unchanged | (no visible change) |

### M1. Small-screen pass

Phone viewport 390×844.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open Explore. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 3 records, as MCP returns | [m1-01](m1-01.png) |
| 2 | At 390×844, open The Winter Program event page. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 12 records, as MCP returns | [m1-02](m1-02.png) |
| 3 | At 390×844, open Sales. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 32 records, as MCP returns | [m1-03](m1-03.png) |
| 4 | At 390×844, open Payments. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 52 records, as MCP returns | [m1-04](m1-04.png) |
| 5 | At 390×844, open Purchases. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 15 records, as MCP returns | [m1-05](m1-05.png) |
| 6 | At 390×844, open Notices. | Readable without horizontal scrolling, with the records MCP returns. | Page width 390 px; 73 records, as MCP returns | [m1-06](m1-06.png) |

## Intentional differences from the reference

- **Own look.** Turnrow keeps its own name, mark, colours and type, and its posters and section maps are drawn from the records on `<canvas>`; there are no photographs, venue seat maps or "view from seat" images.
- **Section map.** Turnrow's map works by section, with each section's lowest all-in price on it, as on StubHub; rows are a list under "Seating plan". There is no seat-level map.
- **Listings.** No deal score, ratings, "Fan favorite" or sponsored listings. A fixed list of maximum prices replaces StubHub's price slider, and a "Soonest delivery" sort replaces delivery-type filters. Twelve listings show at a time, with "Show more".
- **Checkout.** The order summary and price breakdown sit beside the listings rather than on a separate checkout page. There is no purchase timer and no card entry: the card on file is a label, and Buy takes a maximum total, so a price rise charges nothing.
- **Seller pages.** Built from the proposal's Web page plan and the help pages, not from signed-in screens: the sell flow, My listings, Sales, Payments, Purchases, Claims and Price alerts.
- **Rules that differ from the references.** Turnrow's delivery deadline is the later of the in-hand date and 24 hours after the sale, but no later than 2 hours before the start, which is not SeatGeek's table. A cancelled show refunds the purchase to the card, not a StubHub Wallet credit. A reschedule opens a refund window, which StubHub does not offer. Payouts are paid 72 hours after the show ends, where StubHub's help says up to 8 business days. These are the proposal's rules.
- **One account per run.** The loopback Host binds one run, so Owen is a separate run; there is no sign-in or account switch.
- **Phones.** One column, with the nav scrolling sideways; wide tables keep their first three columns.

## Results by layer

| Layer | Command | Result |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/turnrow/tests/browser.cjs` | PASS, 120 checks over 86 steps in 13 sequences, Node 22.23.2 and 18.20.8 |
| MCP | `npm run app:verify -- --app apps/turnrow`; `node apps/turnrow/examples/mcp-walkthrough.cjs`; `node apps/turnrow/examples/dataset-demo.cjs` | Verifier 49 checks; walkthrough 83 checks; dataset demo 16 checks |
| Business (App only) | `cd apps/turnrow && npm test` | 48/48, Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests; all three run separately.
