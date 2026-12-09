# GUI comparison: Rinse references and the BrightFold pages

## Evidence used

**References.** BrightFold uses two sets of references.

- Public Rinse pages and vendor-published App Store listing images, captured 2026-11-30 in Chromium 141.0.7390.37 at 1280 × 900. Each has a URL, capture date and SHA-256 in [reference/captures.json](reference/captures.json) (R01–R13).
- The live public pages measured on 2026-12-02 for the layout comparison. The first 2,400 px of each is in [layout/report/](layout/report/index.html), and the URL, time and title of every attempt are in [layout/capture-log.json](layout/capture-log.json). The 2026-12-04 layout run re-measured the BrightFold pages against these recorded reference facts and did not load rinse.com again ([layout/README.md](layout/README.md)).

**Implementation.** The implementation screenshots are listed in [browser/sequence.json](browser/sequence.json), with the time, App version, parent commit, Host runtime, Playwright and browser versions, viewport, locale and time zone. The setup is BrightFold 1.0.0 on the public Web Host (runtime 1.6.0), Playwright 1.56.1, Chromium 141.0.7390.37, 1280 × 900, en-US, America/Los_Angeles.

There are three runs:

- `brightfold-browser`: account `acct-ada`, `fixtures/minimal.json`.
- `brightfold-browser-boundary`: account `acct-theo`, `fixtures/boundary.json` loaded with `env.load_seed`.
- `brightfold-browser-evaluation`: account `acct-lena`, the delivered `data/evaluation.json` (118 orders, 715 notices) loaded with `env.load_seed` under its own clock, 2026-12-31T22:00-08:00.

`sequence.json` → `app_revision` and `app_revision_state` record which App revision the pictures were taken from, and per-file hashes are in [manifest.json](manifest.json). Rinse pictures have the visitor ZIP code and photos of real customers or staff pixelated (`tests/redact.cjs`). Screenshots are review evidence, not runtime assets.

**Bar.** The [GUI note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7330158114) asks for the same visual hierarchy, density and shapes as the product, close enough to recognise at a glance, and measured where the reference is reachable. BrightFold keeps its own wordmark and its violet and sun palette. Where Rinse shows photographs, BrightFold shows freely licensed Wikimedia Commons photographs, credited in [../gui/media/credits.json](../gui/media/credits.json). It takes Rinse's structure, not its branding.

## Reference access

| Workflow state | Rinse reference | Access | Layout measurement |
| --- | --- | --- | --- |
| Home and the pickup entry point | https://www.rinse.com/ | Public | `W1-home` **1.00** |
| Service and price comparison | https://www.rinse.com/services-pricing/wash-and-fold/, https://www.rinse.com/services-pricing/dry-cleaning/ | Public | `W1-wash-fold` **0.96**, `W1-dry-cleaning` **0.96** |
| Pickup date and window selection, services and delivery | Signed-in scheduler. Visual reference: App Store images R06 and R07. | Account only | N/A |
| Review and confirm | Signed-in scheduler, step 3/3 (R07) | Account only | N/A |
| Upcoming order, change, cancel | Signed-in home card (R13). The R08 FAQ describes it. | Account only | N/A |
| Tracking and receipt | Signed-in tracker (R12). The receipt arrives by email (R11 FAQ). | Account only | N/A |

On the public site, the "Pickup / Where" widget links to `/customers/signup/`, and `/customers/start/` redirects there; [layout/probe.json](layout/probe.json) records both. The approved proposal excludes creating production accounts, so the signed-in states are N/A pairs, each with this reason. A help article about a step is not that step's page. **The FAQ pages and App Store images are therefore visual references only, not measured pairs. The reviewer accepted them as the references for the signed-in states on 2026-12-03 (comment 7395360625).**

## Matched states

The Layout column gives the measured pair score from [layout/](layout/README.md), or N/A.

| # | Reference (what it shows) | BrightFold state | Same information, same place | Intentional differences | Layout |
| --- | --- | --- | --- | --- | --- |
| W1 | rinse.com home ([layout report](layout/report/index.html)): header with logo, Services and Pricing and other links, location and Log in. Full-height hero with the headline, the Pickup / Where pill and a reviews badge, a press strip, then a two-column scroll section. | [01 home](browser/01-W1-start.png), [ui-4](browser/ui-4-home-header.png) | Header in the same arrangement, white over the hero photograph and white once you scroll: wordmark left, primary links, then location and account at the right. Full-height hero with a two-line condensed headline at 88 px over 20 px body text, as on Rinse, the **Pickup / Where** pill showing the next open window and saved address, and a badge under it (the customer's upcoming order instead of reviews). A strip along the hero's bottom edge. Then "How BrightFold works" in 512 + 512 px columns. | BrightFold's own wordmark and palette; the hero shows BrightFold's own Wash & Fold bag, where Rinse shows its branded bag. BrightFold's links are its own workflows (Services & Pricing, Schedule a pickup, My orders, Notices & invoices). Rinse's Rinse Go, For Business and Locations menus belong to services outside v1, so they are not modelled. The right side shows the simulated clock as plain small text, the postal code, the signed-in customer and an icon Refresh instead of a ZIP picker and Log in, because the page belongs to one bound account. The promise strip states BrightFold's terms (3-day turnaround, next-day rush, 2 h cutoff, 15-minute quote, 66 cities) instead of press logos. | **1.00** |
| W1 | [R01](reference/R01-wash-fold-pricing.png) and the live Wash & Fold page: service tab pill, hero with text, Pickup / Where pill and video, "Laundry that works for your week" beside Full and Flex bag cards, question cards, "How it works" in four steps | [02 Wash & Fold](browser/02-W1-compare-wash-fold.png), [ui-1](browser/ui-1-bag-carousel.png), [ui-2](browser/ui-2-compare-bags.png), [ui-3](browser/ui-3-header-pill.png) | The same tab pill under the header. A 458 + 550 px hero with the same pill. The same section title beside the Full bag ($75) and Flex bag ($45) cards, each a photo carousel with arrows and four dots. "Compare Wash & Fold bags" opens a comparison of the two bags on the page. Three question cards with a contact strip, then four steps with arrows. Once you scroll past the hero pill, a compact Pickup / Where pill sits at the right end of the header. | The detergent choice (standard or fragrance-free, same price) is a line under the bag section and a step in the scheduler. The contact strip links to My orders and Notices, since there is no support channel in v1. | **0.97** |
| W1 | [R02](reference/R02-dry-cleaning-prices.png) and the live Dry Cleaning page: hero, "How it works", Pricing grid of category cards with an image band and price rows, "About our fees" | [03 Dry Cleaning](browser/03-W1-compare-dry-cleaning.png) | The same hero, four steps, a three-across grid of 348 px price cards (image band with the category name, then rows), and the fee explanation below. | Six garments in three groups, from the approved catalog, at Rinse's published San Francisco prices, under photos of people wearing them. The price cards are lists without buttons, as on Rinse; you book from the Pickup / Where pill. Three more cards state what is included, the fees (pickup & delivery $14.95, $30 minimum order, $5 late cancellation, $0 after a provider closure) and the timing (3 days; Dry Cleaning cannot be rushed). There is no Hang Dry tab, because BrightFold has no such service. | **0.96** |
| W1 | [R03](reference/R03-detergent-faq.png) Detergent type saved on the customer profile | [02 Wash & Fold](browser/02-W1-compare-wash-fold.png), [05 select](browser/05-W1-select.png) | Detergent belongs to Wash & Fold and comes from the saved preference, or is marked as unset | Standard and Fragrance-free rather than Scented and Hypoallergenic. The saved value is shown but not edited, since no preference write is in scope. | in W1-wash-fold |
| W1/W2 | [R06](reference/R06-app-choose-pickup-date.jpg) "Choose your pickup date": large date cards (month, day, Tonight), the visit-window text, "Your delivery is scheduled for" | [04 schedule](browser/04-W1-schedule-open.png), [05 select](browser/05-W1-select.png) | "Choose your pickup date" with the same large date cards (month, day, Today or Tomorrow) and the window explanation. A second picker titled "Your delivery is scheduled for", with the earliest-return rule. | Every window appears as a chip showing places left, Full, Closed by BrightFold or Booking closed; Rinse uses one fixed 8–10 PM window. Return delivery is its own reserved window, because the approved scope reserves both. | N/A (account only) |
| W1/W2 | [R07](reference/R07-app-services-delivery.jpg) "SCHEDULE step 3/3", "Services & delivery", Added badge, delivery Edit, "Schedule my order", the perks list | [05 select](browser/05-W1-select.png) → [06 quote](browser/06-W1-quote.png) | Step chips (Pickup, Services, Return, Review & confirm), service cards with "✓ Added", and a full-width primary call to action above a perks list (free reschedule or cancel, simulated invoice) | One page with a sticky summary instead of three wizard screens. Approved W1/W2 require a stored itemized quote before confirmation, so the call to action is "Get itemized quote", followed by Review & confirm with validity and cancellation terms. | N/A (account only) |
| W2 | [R04](reference/R04-time-window-faq.png) Fixed visit window | [06 quote](browser/06-W1-quote.png), [07 confirmed](browser/07-W2-confirmed.png) | Pickup and return windows shown in the review and on the order | Explicit two-hour windows from the synthetic schedule | N/A |
| W3 | [R08](reference/R08-cancel-reschedule-faq.png) Cancel or reschedule an upcoming pickup | [12 amend review](browser/12-W3-amend-review.png), [14 cancel review](browser/14-W3-cancel-review.png), [23 late fee](browser/23-W3-late-cancel-review.png) | Change and cancel actions on the upcoming order | Rinse charges no cancellation penalty and handles changes by text or email. BrightFold applies the approved fictional rule ($0 before the 2-hour cutoff, $5 after, free after a provider closure) and makes changes self-service through a quote. | N/A (account only) |
| W3/W4 | [R13](reference/R13-app-pickup-scheduled.jpg) "Pickup scheduled" card on the signed-in home | [01 home](browser/01-W1-start.png) badge, [07 confirmed](browser/07-W2-confirmed.png), [30 orders on the delivered data](browser/30-W3-orders-delivered-data.png) | The upcoming order is the first thing on the home page (date, service, open action) and heads the order list. Orders are named by service and pickup day, as the Rinse card names its pickup by date. | Orders are grouped as Needs attention, Upcoming, With BrightFold and Past, instead of one home card. Past orders are shown eight at a time, newest first, under month headings. | N/A (account only) |
| W4 | [R12](reference/R12-app-track-pickup.jpg) Progress track with stops, then "PICKUP INFO" with address, time and a highlighted note | [16 delay](browser/16-W4-delay.png), [19 closure](browser/19-W4-closure.png) | A horizontal track with dots and dashed links above the pickup and return cards. The address and a highlighted driver-note box follow. | The track covers the whole custody lifecycle (scheduled → delivered), not live driver location. Delay and closure banners with a rebooking button are BrightFold additions required by W4. | N/A (account only) |
| W4 | [R09](reference/R09-how-it-works.png), [R10](reference/R10-after-pickup-faq.png) Pickup → cleaning → delivery | [19 closure](browser/19-W4-closure.png), [25 invoice](browser/25-W4-invoice.png) | The same stage names in the track and timeline | Each stage comes from an Infra provider event and appears as a notice | N/A |
| W4 | [R11](reference/R11-total-cost-faq.png) Itemized receipt after delivery | [25 invoice](browser/25-W4-invoice.png), [28](browser/28-W4-notices-delivered-data.png) and [29](browser/29-W4-notices-page-2.png) notices on the delivered data | An itemized document issued at delivery from the order's items | Marked "Simulated · not a payment", with no payment, pre-authorization or delivery fee. It is the approved simulated invoice, shown in-App rather than emailed. | N/A |

## Workflow sequences (start → control → intermediate → outcome)

Every step names the control clicked and the expected result. Each records the route, the visible text, the Core version, the clock, the last receipt key and an independent MCP read of the same run. The step details are in `sequence.json` → `steps`.

| Workflow | Ordered screenshots | Failure, edit and cancel paths |
| --- | --- | --- |
| W1 Services and quote | [01 home](browser/01-W1-start.png) → [02 Wash & Fold](browser/02-W1-compare-wash-fold.png) → [03 Dry Cleaning](browser/03-W1-compare-dry-cleaning.png) → [04 Pickup / Where pill](browser/04-W1-schedule-open.png) → [05 garments and windows](browser/05-W1-select.png) → [06 itemized quote](browser/06-W1-quote.png) | MCP reads confirm the catalog values on the page. A quote holds no place: the MCP read shows pickup capacity unchanged. Too-early return windows are disabled. |
| W2 Booking | [06 review](browser/06-W1-quote.png) → [07 confirmed](browser/07-W2-confirmed.png) → [08 after reload](browser/08-W2-reload.png) | The GUI write is visible through MCP and survives a reload (`#/orders/order-007`) |
| W3 Amend and cancel | [09 invalid no-change](browser/09-W3-no-change.png) → [10 stale form](browser/10-W3-stale-form.png) → [11 refreshed](browser/11-W3-refreshed.png) → [12 amend review](browser/12-W3-amend-review.png) → [13 amended](browser/13-W3-amended.png) → [14 cancel review](browser/14-W3-cancel-review.png) → [15 cancelled](browser/15-W3-cancelled.png) → [23 late-fee review](browser/23-W3-late-cancel-review.png) → [24 late cancelled](browser/24-W3-late-cancelled.png) → [26 closure exception](browser/26-W3-closure-exception.png) → [27 denied](browser/27-W3-denied.png) | Invalid request. A stale form against an independent MCP amendment. The independent update visible after refresh. $0 and $5 fees. The provider-closure waiver after the cutoff. A foreign-order deep link denied. |
| W4 Progress and invoice | [16 delay](browser/16-W4-delay.png) → [17 pick replacement](browser/17-W4-rebook-pick.png) → [18 rebooked](browser/18-W4-rebooked.png) → [19 closure](browser/19-W4-closure.png) → [20 stale after a clock change](browser/20-W4-clock-stale.png) → [21 expired quote](browser/21-W4-expired-quote.png) → [22 final rebook](browser/22-W4-final-rebook.png) → [25 invoice](browser/25-W4-invoice.png) | Infra events appear after Refresh. Expiry and a stale version are both visible. Earlier windows stay listed, and there is exactly one invoice. |
| Delivered data (run `brightfold-browser-evaluation`) | [28 notices](browser/28-W4-notices-delivered-data.png) → [29 "Older", page 2](browser/29-W4-notices-page-2.png) → [30 My orders](browser/30-W3-orders-delivered-data.png) | 715 notices: 12 a page under day headings, 60 pages, 2,659 px tall (88,134 px before). 118 orders: the open order, then 8 of 117 past orders under month headings, 2,136 px (14,956 px before). No row ends in an order ID. Page 2 is in the route (`?page=2`), survives a reload, and Back returns to page 1. The MCP reads give the same totals. |

Every route is checked in both directions: `sequence.json` → `route_checks` records, right after step 03, Back to Wash & Fold ([picture](browser/route-1-back-wash-fold.png)), Forward to Dry Cleaning and a typed hash to each tab without a reload. Each check compares the hash, the page heading and the selected tab.

The walkthrough also sends forbidden requests straight to the Host; they are recorded in `sequence.json` → `host_checks`:

- a management tool through the business route (403);
- a client-selected role (400);
- a write without the CSRF token (403);
- state or fixture downloads (404).

It also checks that the App's icon `/favicon.svg` is served (200) and linked from the page (`pale.web` `icon`), and that every photograph on the three public pages loads (`photo_checks`).

The page console reported no errors outside that deliberate probing. On the first submission, the `favicon.ico` 404 was the only console error a person saw, because that Host had no route for an icon. With `main` merged the page links `/favicon.svg`, and the browser no longer requests `/favicon.ico`.

## Side by side at the same width

The [review of 2026-12-03](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7395360625) asked for the pages to be judged beside the Rinse captures, not by the average. `tests/side-by-side.cjs` places four BrightFold states beside the captures already in this folder, at the same width, in [side-by-side/](side-by-side/side-by-side.json); the re-review of 2026-12-08 judged the three public pages this way. The Rinse side of the home, Wash & Fold and Dry Cleaning pictures is the first 2,400 px of the live page from the layout run, pixelated; only the facts cover their full length.

| Picture | Rinse | BrightFold |
| --- | --- | --- |
| [home.jpg](side-by-side/home.jpg) | rinse.com home | `#/` at 1280 px |
| [wash-fold.jpg](side-by-side/wash-fold.jpg) | Wash & Fold page | `#/services/wash-fold` at 1280 px |
| [dry-cleaning.jpg](side-by-side/dry-cleaning.jpg) | Dry Cleaning page | `#/services/dry-cleaning` at 1280 px |
| [order.jpg](side-by-side/order.jpg) | App Store images R13 (pickup scheduled) and R12 (track pickup), 600 px wide | `#/orders/order-005` at 600 px |

**Would somebody who uses Rinse take these pages for it?** They would recognise the product at a glance, but would not take the pages for Rinse's own: BrightFold keeps its own wordmark, palette and name by design. What now matches:

- the header order;
- the full-height hero with a two-line condensed headline at 88 px over 20 px body text;
- the Pickup / Where pill with a badge below it, and the strip along the hero's foot;
- on Wash & Fold, the tab pill, the 458 + 550 px hero, the section title beside two bag cards, three question cards with a contact strip, and four steps;
- photographs that show what Rinse's show (review round 3): BrightFold's own bag in the home hero, the Full and Flex bags in the bag cards with four photos each, BrightFold's garment bag on Dry Cleaning, and people wearing the garments in the price-card headers, with light overlays;
- the header: white over the Home hero, plain clock text, an icon Refresh, and the compact Pickup / Where pill on the service pages once you scroll;
- the controls: bag carousels, "Compare Wash & Fold bags" comparing the two bags, and price cards without buttons;
- the prices themselves, which are Rinse's published San Francisco prices.

Before round 2, the type was two steps smaller (14 px body, 60 px heading) and drawn artwork stood where Rinse shows photographs. Before round 3, the photographs were stock rooms and objects under a dark violet wash, and the header began with a yellow "Simulated" pill and a Refresh button.

What still reads differently, most visible first:

1. **The photographs are licensed, not commissioned.** The bags are real bags photographed by others with BrightFold's label added. Where Rinse plays a video of its bag beside the Wash & Fold text, BrightFold shows a still photograph of its two bags.
2. **Shorter pages.** Rinse continues with reviews, app promotion, an FAQ and locations, which are outside v1.
3. **The order.** R13 and R12 are phone screens with a map tile and the Valet's name. At the same 600 px width, BrightFold's order keeps the same order of information: status track, pickup and return cards, and a highlighted driver note. It has no map and no driver, because live driver tracking is outside v1.
