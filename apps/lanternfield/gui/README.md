# Lanternfield web pages

Served by the shared Web Host (`runtime/web/server.cjs`) through the `pale.web` extension in
`contribution/gui.json`:

```
node runtime/web/server.cjs --app lanternfield --registry apps/lanternfield/registry.json --run web-demo
```

The page talks only to the Host's `/api/call`, which forwards to the Lanternfield MCP tools on the run's Agent
connection. There is no browser-side store and no embedded copy of the dataset.

| File | Role |
| --- | --- |
| `index.html` | Page shell (served at `/`) |
| `src/app.js` | Controller: session from the access link, router, header, status line, footer, scroll position per page |
| `src/ui.js` | DOM helpers, formatting, MCP calls, writes with `expected_version` and one `request_id` per intended change, stale-version block, messages next to their control, typed text kept per form |
| `src/stays.js` | Home, search results with filters and map, listing page, Confirm and pay |
| `src/trips.js` | Trips, trip details, confirmation, change, cancel, review |
| `src/guest.js` | Messages, wishlists, Experiences, Services, account, host view, credits |
| `src/style.css` | Styles (no inline styles, as the Host's content security policy requires) |
| `src/logo.svg` | The App's own logo, self-made |
| `src/view.js` | Renderer reference kept for `renderer_ref` |
| `src/maps/` | USGS The National Map images, two levels per city, and `maps.json` (request box, returned extent, date, sha256) |
| `src/photos/` | Bundled Wikimedia Commons photos and `photos.json` (empty until the owner builds them, see below) |

| Route | Page | Tools |
| --- | --- | --- |
| `#/` | Search bar (where, dates, who), categories, popular homes per city | `search.stays`, `wishlists.list` |
| `#/s/CITY?check_in&check_out&adults&children&infants&pets&category&type&price_min&price_max&bedrooms&beds&baths&amenities&instant&self&hood&sort&page&zoom` | Results as photo cards with totals for the dates, filters, sort, pages, the city map (city or center) and neighborhood chips, wishlist hearts | `search.stays`, `wishlists.list`, `wishlists.update` |
| `#/rooms/ID?check_in&check_out&...` | Photos, host, highlights, description, sleeping, amenities, two-month calendar, reviews with six categories, map, host card, house rules, safety, cancellation; booking card with the composed price | `listings.get`, `quotes.get`, `wishlists.list` |
| `#/book/ID?check_in&check_out&...` | Confirm and pay: dates and guests (requoted), saved guests, saved or other simulated card, cancellation policy, price details | `listings.get`, `account.get`, `quotes.get`, `bookings.create` |
| `#/trips/ID/confirmed` | Booking confirmation | `bookings.list` |
| `#/trips?tab=upcoming\|past\|cancelled` | Trips by phase, find by confirmation code | `bookings.list`, `bookings.find` |
| `#/trips/ID` | Trip details: dates, guests, code, policy, price lines, payment, refunds, changes, cancellation, actions or why none | `bookings.list`, `listings.get`, `services.get` |
| `#/trips/ID/change` | New dates and guests, preview (any edit removes it), confirm | `bookings.change_preview`, `bookings.change` |
| `#/trips/ID/cancel` | Refund preview and cancel | `bookings.cancel_preview`, `bookings.cancel` |
| `#/trips/ID/review` | Overall and six category stars, text | `reviews.create` |
| `#/inbox`, `#/inbox/THREAD`, `#/inbox/new?listing&booking` | Conversations, thread, new message to a host | `messages.list`, `messages.send`, `listings.get` |
| `#/wishlists`, `#/wishlists/ID` | Wishlists, items, rename, delete, remove | `wishlists.list`, `wishlists.update` |
| `#/experiences?category&date`, `#/experiences/ID?from` | Chicago Experiences, times with spots left, book | `experiences.search`, `experiences.get`, `bookings.create` |
| `#/services?category&date`, `#/services/ID?from` | Chicago Services, packages and times, book | `services.search`, `services.get`, `bookings.create` |
| `#/account` | Profile, simulated card, saved guests, preferences, trips, reviews written | `account.get` |
| `#/host` | Host view (read only): upcoming reservations, listings, month calendar with the reason for each unavailable night, reservations, earnings | `host.summary` |
| `#/credits` | Map and photo credits | none (reads `maps.json` and `photos.json`) |

All tool names carry the `lanternfield.` prefix; none appears on a page. A refused write is explained next to
its button and scrolled into view; field messages name the field. A write refused because the page is stale
("This page changed since it was loaded") shows a Refresh button, and every further press is refused without
sending until the page is refreshed: a refusal never updates the page's version. A press whose answer is lost
says that it is not known whether it went through; the request id and arguments are kept for the tab, so the next
press, also after leaving the page and coming back, sends the same request and is never done twice. Typed text is
kept per form (checkout card, change, review, message composer, rename), not per address, and cleared once the
write succeeds. Success messages stay on the page they lead to until the next navigation. Back returns to the same
place in a list. Date fields never allow a date before the run's today. Hyphenated words and numbers never break
across lines on a phone.

Map: the results page shows the USGS image of the city and the city center. Listings carry no location until the
owner supplies neighborhood boundary files, so there are no listing markers yet and the neighborhood chips beside
the map filter the list; the caption says so.

Photos: `src/photos/photos.json` is empty and every photo slot shows a plain "No photo" box. The owner builds
the photos on a machine whose requests Wikimedia Commons accepts (it answered HTTP 429 to the build environment):

```
node apps/lanternfield/scripts/photo-candidates.cjs --check yes
node apps/lanternfield/scripts/collect-photos.cjs --cache <work dir>
node apps/lanternfield/scripts/build-photos.cjs --images <image dir> --download yes --sheet <contact-sheet.jpg>
# look at every picture on the sheet; list rejects in scripts/photo-exclusions.json; collect and download again
node apps/lanternfield/scripts/build-photos.cjs --images <image dir>
node apps/lanternfield/scripts/build-photos.cjs --check yes
node apps/lanternfield/tests/browser.test.cjs
```
