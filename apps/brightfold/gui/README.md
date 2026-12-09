# BrightFold Web interface

**Audience:** the customer on one bound BrightFold account, or an Agent or user simulator acting for them. There is no reviewer, admin or provider console. Provider events, seeding, reset and clock changes stay on the separate Infra MCP connection.

**Host:** the public business Web Host, `runtime/web/server.cjs`. `contribution/gui.json` declares it as `pale.web` v1: the `gui/index.html` page, the `gui/src/app.js` controller, and the business audience `agent` and `user`. The legacy top-level surface in that file stays `reviewer`-only, because Core's contribution check requires it (`runtime/core/contribution.cjs`); it does not add a reviewer console.

`pale.web` also declares `"root": "gui"` and `"icon": "gui/favicon.svg"` (Host on `main` `a53babc` or later). The Host serves the page, the controller, its own shared `client.js` and `style.css`, the icon at `/favicon.svg`, and the photographs under `gui/media/` from the App root. It binds to loopback, requires a per-start session with CSRF, and forwards only Agent-visible business tools. The page calls `/api/call` with the same tools and arguments an Agent would use, so its pages and the MCP tools read and write the same run-scoped state and the same clock.

```sh
node runtime/web/server.cjs --registry apps/brightfold/registry.json --app brightfold --run laundry --profile sandbox
```

## Pages and the product structure they follow

The pages follow Rinse's public site: the same visual hierarchy, density and controls in roughly the same places. They keep BrightFold's own wordmark, palette and illustrations. Inside the account they follow the screens of Rinse's App Store listing.

Every page has a header with the wordmark, Services & Pricing, Schedule a pickup, My orders and Notices & invoices, followed by the simulated clock, the postal code, the customer and Refresh. Every page ends with a site footer. Each page has a hash route, so a reload or a deep link reopens it. The route also holds the service tab, the selected order and a list's page and filter, so Back, Forward and a typed link return the same page and state.

**Type.** As on Rinse's public pages, the body text is 20 px and the home hero heading is 88 px, in condensed capitals; public-page copy runs 17–20 px. The signed-in pages use a 17 px reading size, after the Rinse app screens.

**Names, not IDs.** Orders are named by service and pickup day ("Dry Cleaning · pickup Fri, Nov 27"), with the year when it is not the year of the simulated clock. Internal order, quote, invoice and pricebook IDs are not shown; they remain in `data-*` attributes for tests.

| Route | Page | Structure | Workflow |
| --- | --- | --- | --- |
| `#/` | Home | Full-height hero with the **Pickup / Where** widget (the next open window from `slots.list` and the saved address), the upcoming or needs-attention order, and a promise strip. Below it, "How BrightFold works" in two 512 px columns: a sticky illustration and four steps with the service summary card. | W1 start |
| `#/services/wash-fold`, `#/services/dry-cleaning` | Services & Pricing | Service tab bar under the header. Two-column hero with the Pickup / Where widget. Wash & Fold: Full bag and Flex bag cards, each a photo carousel with arrows and four dots, a "Compare Wash & Fold bags" link that opens a comparison of the two bags on the same page, the saved detergent preference, question cards and four "How it works" steps. Dry Cleaning: four steps, a three-across grid of price cards (garment groups under photos of people wearing them, Included, Changes & fees, Timing) that are lists without buttons, as on the reference, and a fee explanation. Once the page's own Pickup / Where pill scrolls out of view, a compact Pickup / Where pill appears at the right end of the header. All prices, turnaround times and fees come from `catalog.get`. | W1 compare |
| `#/schedule` | Schedule a pickup | Step chips (Pickup → Services → Return → Review & confirm). Address cards, date cards (Today, Tomorrow, weekday, open count), window chips (places left, Full, Closed by BrightFold, Booking closed), service cards with Added, garment steppers, detergent cards, and a return picker that opens on the first eligible day. A sticky order summary with "Get itemized quote". | W1 → W2, W3 changes, W4 rebooking |
| `#/review` | Review & confirm | The stored quote: itemized table, price basis (current rates with pricebook revision, or accepted price kept), pickup and return cards, validity, free-cancellation time and late fee. A cancellation shows the fee, its reason and the windows released. Confirm buttons, plus Edit choices or Keep my order. | W2, W3 |
| `#/orders/<id>?page=N` | My orders | Orders grouped as Needs attention, Upcoming, With BrightFold and Past. Past orders are listed newest first, eight a page, under month headings, with Newer / Older controls. The order card has a six-step progress track, rebooking banners, pickup and return cards with reservation status, the driver note, items and accepted price, and Change order, Change return window and Cancel order (with its fee). Below it are every window ever reserved and the timeline. Controls are enabled from `orders.get` `options`, the same rule functions the server enforces. | W3, W4 |
| `#/notices/<id>?page=N&show=changes` | Notices & invoices | Notices feed, newest first, twelve a page under day headings, with filters (All, Delays & closures, Invoices & fees) and Newer / Older controls. Each row names its order by service and pickup day. The selected order's simulated invoice or cancellation fee record carries a "Simulated · not a payment" stamp, followed by the order's history. | W4 |

The measured comparison of the three public pages against the live Rinse pages is in [../evidence/layout/](../evidence/layout/README.md). The state-by-state reference comparison is in [../evidence/comparison.md](../evidence/comparison.md).

## Interaction rules

- **Shared state:** there is no browser-side business store. Refresh re-reads the App and checks that every read shares one Core version. A deep link to an order goes through the same authorized read, so a foreign ID shows the server's denial and nothing else.
- **Routes:** the page is redrawn whenever the address differs from what is on screen, including a change of service tab, list page or filter. A Back, Forward or typed hash that arrives while a request is in flight is applied when the request finishes.
- **Stale forms:** forms and reviews keep the version they observed. A stale write shows a conflict banner and saves nothing. The banner stays visible under the header while scrolling. "Refresh now" re-reads. On a review, "Refresh and recheck this quote" re-reads the version and lets the server recheck the stored quote, which then reports expiry or changed terms.
- **Retries:** an unchanged write reuses its request ID, so a lost response cannot repeat an effect.
- **Simulated time:** the header shows the App's virtual clock from `as_of` as plain small text; Refresh is an icon button beside the customer name. On Home the header sits over the hero photograph in white and turns white once you scroll. Cutoffs and availability come from the server.
- **Safety:** all text goes through the shared `el()` helper as text nodes, with no HTML injection. Styling uses a constructed stylesheet owned by the controller, compatible with the Host's `style-src 'self'` CSP. Icons are original BrightFold line drawings on `<canvas>`, marked `aria-hidden`. Nothing is fetched from another origin. The Host and its CSP are unchanged.

## Pictures

Photographs stand where Rinse shows photos or video, and show what Rinse shows there (review comment 7512452304): BrightFold's own Wash & Fold bag in the home hero, the Full and Flex bags together in the Wash & Fold hero and in the two bag cards (four photos each: the bag, a second view, its label and both bags side by side), BrightFold's Dry Cleaning garment bag in the Dry Cleaning hero, and people wearing a shirt, jeans and a dress in the garment price-card headers. They are freely licensed photos from Wikimedia Commons (CC0, CC BY 2.0, CC BY-SA 4.0); BrightFold's label was added to the bag photographs, and the overlays on the hero and the price cards are light. No face is shown. [`gui/media/credits.json`](media/credits.json) gives each one's title, author, licence, source page and the change made, and the footer's "Photo credits" lists them. No Rinse picture is used. The full-size downloads and the preparation script stay outside the repository.

## Not implemented in v1

- Editing the saved detergent preference or addresses (no write tool for them is in scope).
- Payment methods, tips, chat or support, push notifications and live driver tracking.
- Multi-account switching and a mobile app.
- Rinse's Hang Dry service, subscriptions and promotions.

The layout collapses to one column below 980 px, but no native packaging is promised.
