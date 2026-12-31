# Evidence index

Verified on 2026-12-31 on branch `env/earthbnb-proposal` (head db573fb plus this working tree), Node v22.23.5,
Playwright 1.56.1 with Google Chrome for Testing 158.0.8127.88 (headless). Commands from the repository root
unless they start with `cd apps/lanternfield`:

| Command | Result |
| --- | --- |
| `npm run app:verify -- --app apps/lanternfield` | `passed: true`, 55 of 55 checks passed |
| `cd apps/lanternfield && npm test` | 32 tests, 32 pass, 0 fail (business, events, data) |
| `node apps/lanternfield/tests/browser.test.cjs` | `PASS 116 browser checks` (1280 x 900 and 390 x 844); every check and the sequences in `browser/report.json`, screenshots in `browser/` |
| `cd apps/lanternfield && node scripts/generate.cjs --check` | Dataset regenerates identically (13 files, sha256 4a6728c871a40ff10cb4a82d37c266b73c16c4ef18bf6d5f45a1a0d3fd66a38e) |
| `cd apps/lanternfield && node scripts/build-contracts.cjs --check` | Contracts are up to date. |
| `cd apps/lanternfield && node scripts/coverage.cjs --check` | Coverage is up to date; every month of the window has bookings, messages and reviews in every city. |
| `cd apps/lanternfield && node scripts/build-maps.cjs --check yes` | Map images match maps.json. |
| `cd apps/lanternfield && node scripts/photo-candidates.cjs --check yes` | Photo candidates are up to date: 212 items, 604 slots. |
| `cd apps/lanternfield && node scripts/build-photos.cjs --check yes` | Photos match photos.json: 0 photos (none bundled yet, see Gaps) |
| Layout comparison (`layout/`) | Not run: the reference pages are captured by hand by the owner, as the plan says (see below) |

## 1. GUI: reference, implementation and workflow sequence

Pages and routes: `../gui/README.md`. Every page of the plan's Section 2 table is implemented on the shared Web
Host and reachable from the header (Stays, Experiences, Services, Switch to hosting, Wishlists, Trips, Messages,
account): home, results, listing, checkout, confirmation, trips, trip details, change, cancel, review, inbox and
thread, wishlists, Experiences list and page, Services list and page, account, host view, plus credits.

**Reference screenshots and layout pairs: pending, owner work.** The plan takes one screenshot per original page by
hand in a normal browser; nothing is automated and the reference site is never accessed from the build
environment. The eight scored pairs (home, results, listing, checkout, two Experiences pages, two Services pages,
same state and viewport) and the `gui-layout-compare` report go in `layout/` once the owner has captured them;
the Lanternfield side of each pair is the matching route above at 1280 x 900. Pages without a scored pair (trips,
trip details, change, cancel, review, inbox, wishlists, account, host view) are offered for manual review, as the
plan's table says.

**Implementation screenshots** (`browser/`, run `browser-lanternfield`, seeded guest Grace, run clock Tue, Dec 8,
2026, 10:00 Pacific; 1280 x 900 unless named phone, which is 390 x 844): home, results, listing, checkout field
message, confirmation, stale refusal, lost answer, change preview, message thread, host view, host cancellation,
results, listing and trip at phone width, checkout message at phone width.

**Ordered sequences** (from `browser/report.json`; each write is checked in App state through a separate Infra MCP
connection, and figures on screen are compared with Agent MCP reads):

| # | Workflow | Start | Action | Observed result |
| --- | --- | --- | --- | --- |
| 1 | search | Home | Where Chicago, Jan 15 to 18, 2027, 2 adults, Search; Filters, Instant Book; a neighborhood chip; Clear all | 41, 25 and 4 places, each equal to `search.stays`; the map shows the USGS city image and says home locations are not placed yet; Zoom in shows the center |
| 2 | invalid filter | Results, Filters | Minimum $300, maximum $100, Show places | "The maximum price is lower than the minimum price." next to the button, in view |
| 3 | back keeps place | Results scrolled down | Open the 8th card, then Back | same scroll position |
| 4 | listing and quote | Listing, Jan 15 to 18 | Read the booking card; pick Jan 15 to 17 in the calendar; Show more reviews | total and lines equal `quotes.get`; requoted for 2 nights; 18 reviews shown |
| 5 | invalid card | Confirm and pay | Another simulated card, last 4 "12a", Confirm and pay | message under the field and next to the button, in view; nothing booked |
| 6 | typed text kept | Confirm and pay with last 4 typed | Back to the listing, Reserve again | card choice and last 4 still filled |
| 7 | book a stay | Confirm and pay, Jan 15 to 18, 2 adults | Double press Confirm and pay | exactly one booking; confirmation page with code, total and "Your reservation is confirmed."; still there after reload |
| 8 | stale page | Confirm and pay open; another connection creates a wishlist | Confirm and pay, then again | both refused: "This page changed since it was loaded. Refresh the page before trying again." in view with a Refresh button; nothing booked; after Refresh the page works |
| 9 | lost answer | Confirm and pay | Answer cut after the server booked; go to Trips; come back; press again | "we do not know yet whether this went through" (also after coming back); the second press sends the same request: still one booking, confirmation opens |
| 10 | trips | Trips | Tabs Upcoming, Past, Cancelled; open a past and a cancelled trip | price lines, payment, refund line; no change or cancel on a cancelled trip |
| 11 | change | Trip, Jan 15 to 18 | New checkout Jan 19, Preview; edit Adults (preview removed); Preview; Confirm change | new total and difference equal `bookings.change_preview`; stored Jan 15 to 19; success message on the trip page |
| 12 | cancel | Trip from sequence 9 | Cancel page, double press Cancel reservation | refund equal to `bookings.cancel_preview`, applied once; reads Cancelled; a second cancel is refused |
| 13 | review | Completed stay | Overall stars and text, Submit (categories missing); leave and come back; six categories; Submit | missing categories named in view; text and stars kept; one review stored; "You reviewed this stay." |
| 14 | message with host reply | Thread with the host | Type, leave and come back, Send; Infra event `lanternfield.host.replied`; reload | text kept, message stored, composer cleared; host reply shown |
| 15 | wishlist | Austin results | Heart on a card, new wishlist "Austin in spring" | stored with the home; heart pressed; the list made by the other connection is shown too |
| 16 | Experience and Service | Experience page; Service page | Choose a time, 2 guests, double press; choose a time, Confirm | one booking each at the shown price |
| 17 | account and host view | Account; Switch to hosting | Read | profile, saved guests, reviews written (new one included); listings, month calendar with a reason on every unavailable night (count equal to `host.summary`), earnings |
| 18 | host cancellation | Trip from sequence 11 open | Infra event `lanternfield.booking.host_cancelled`; press Cancel reservation on the open page | refused as already cancelled; trip reads Cancelled by host with the full refund |
| 19 | phone width | Every route (27 pages) at 390 x 844 | Open | no word split across lines (every word measured), no horizontal scroll, no internal text; the checkout message scrolls into view |

Also checked: no tool name, record id, field name or raw value on any page; date fields never allow a date before
the run's today; no page errors other than the one request cut on purpose; no request leaves the local Host; the
page never loads dataset files. GUI, MCP and business results are reported separately: the business and MCP
behaviour is covered by `npm test` and `app:verify`, the pages by the browser test.

## 3. Environment dataset coverage

Report: `../dataset/coverage.json`, built by `scripts/coverage.cjs` over the delivered records (dataset sha256
above), counted by month and city in each city's IANA zone for 2025-01-01 to 2026-12-31. Every business record is
synthetic (`lanternfield-gen` 1.0.0, seed `lanternfield-2026-12`, label `synthetic` with method, generator, version
and seed on every record); records after the window (bookable calendar to 2027-03-31) and messages before it are
counted apart. Real sources in the report: USGS The National Map images (6 images, collected 2026-12-31, request box,
returned extent and sha256 in `gui/src/maps/maps.json`); lodging taxes are provisional and unverified (8
components); registry counts, neighborhood boundaries and photos are not supplied yet. `contribution/dataset.json`
lists each source with its URI, licence and collection or generation details.

## Gaps and owner inputs

| Item | State | What the owner supplies |
| --- | --- | --- |
| Photos | none bundled; every slot shows "No photo" | Run the commands in `../gui/README.md` on a machine whose requests Wikimedia Commons accepts (it answered HTTP 429 here); review the contact sheet and fill `scripts/photo-exclusions.json`; rerun the browser test |
| Listing locations and map markers | listings carry `location: null`; the map shows the city and its center, the neighborhood chips filter the list | Neighborhood boundaries as `sources/boundaries/<city>.json` (US Census TIGER/Line or the city portals), then `node scripts/generate.cjs` |
| Registry counts | interim neighborhood weights | `sources/registry/<city>.json` from data.austintexas.gov, data.cityofchicago.org, data.sfgov.org (counts by neighborhood and licence type only) |
| Price index | interim city levels | `sources/gsa-per-diem.json` from gsa.gov per diem rates, FY2025 to FY2027 |
| Taxes | provisional, unverified, labelled on every quote | `sources/taxes.json` checked against the state and city tax authority pages |
| Layout pairs | pending | Hand captures of the eight original pages, then `gui-layout-compare` into `layout/` |
| Photo credits in `contribution/assets.catalog.json` | the plan names the asset catalog; photos are GUI surface files listed in `gui/src/photos/photos.json` with author, licence and source, because the asset runtime allows 64 assets and the pages need up to 604 slots | Reviewer decision |
