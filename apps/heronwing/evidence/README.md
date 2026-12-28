# Evidence index: Heronwing Airways

All evidence here was produced from this package on 2026-12-28 with Node.js
v22.23.5. Every count below comes from a command that can be rerun from the
repository root.

## Tests

| Command | What it checks | Result |
| --- | --- | --- |
| `node --test apps/heronwing/tests/business.test.cjs` | History build and hash, regeneration byte for byte, derived history rules (same-weekday schedule, joint fare draw, no repeated sets), real snapshot and the 40 of 150 data note, seeds, booking, change, cancel preview equal to the refund, refusals, the three events, the brand and dash check over the package (this folder included for dashes), coverage report, web page declaration | 39 of 39 pass |
| `node apps/heronwing/examples/run.cjs` | The credit user books the same trip as last time for Dec 16 with travel credit before the card, previews and cancels | ok |
| `node apps/heronwing/tests/browser.test.cjs` | The web pages in Google Chrome for Testing 158.0.8127.88 (Playwright 1.63.0) on the shared Web Host, every write checked in App state through a separate Infra connection | 76 of 76 checks pass (`browser/report.json`) |
| `npm run app:verify -- --app apps/heronwing` | Package verification on a copy of the package | passed, 45 of 45 checks |
| `npm run test:web` | Shared Web Host tests | 5 of 5 pass |
| `npm test` | Repository test stages | 22 of 22 stages pass |

## Browser evidence (`browser/`)

`browser/report.json` lists every check and the ordered sequences below.
Pictures `browser/01-home.png` to `browser/17-results-phone.png` were taken
during that run (1440 x 900, and 390 x 844 for the phone pictures). Seed: the
credit user (Sam Whitfield, `fixtures/seed-credit.json`) at 2026-12-01 09:00
America/New_York.

Every write control is double-clicked in the test (Complete Purchase, Choose
on the change page, Cancel this trip; the lookup button too) and makes one
change. The test also checks: each navigation starts at the top of the page;
every result and error is shown in the status line; reload, back and forward
keep the page; typed text is kept after a visit to another page and Back, and
after a stale conflict and Refresh; a booking made over MCP shows in My
Trips; a stale page is refused with a Refresh button and nothing changes; a
schedule change and an airline cancellation show on the trips and on Flight
Status; a five-digit year gives a readable message and keeps the search form;
no internal ids, flight keys, field names or data source labels appear on
any page; no horizontal scroll at 390 px and tables wrap only between words;
the favicon and logo load; no console errors; no request leaves the local
Host and the page never loads the dataset files.

| Workflow | Start | Action | Result |
| --- | --- | --- | --- |
| book with travel credit plus card | Home, credit seed | Search ATL to JFK Dec 16, choose Main Cabin on HWA 2420, keep travel credit, enter a card, double-click Complete Purchase | Confirmation 67SDAX: $115.00 travel credit and $29.00 card |
| sold-out cabin | Results ATL to JFK Dec 10 | Look for a link on Extra Legroom, HWA 2420 | Shown as Sold out, no link |
| book with miles | Results ATL to JFK Dec 16 | Main Cabin on HWA 2378, choose Heronwing Miles, double-click Complete Purchase | Confirmation UWFQRJ, 14,400 miles |
| insufficient miles | Booking page for First Class on HWA 2420, Dec 17 | Choose Heronwing Miles, Complete Purchase | Not enough Heronwing Miles: this trip costs 74,900 miles and your balance is 3,400. |
| search and book with card (round trip) | Home | Round Trip Dec 14 to Dec 16, First Class on HWA 2771 then HWA 1480, card, double-click Complete Purchase | Confirmation CXFN4G, $781.00 card |
| find a trip (wrong last name) | My Trips | Enter 67SDAX and Nobody, Find Trip | No trip matches that confirmation number and last name. |
| find a trip | My Trips | Enter 67sdax and Whitfield, double-click Find Trip | The trip 67SDAX |
| change a flight with a fare difference | Change page for 67SDAX | Enter a card, double-click Choose on HWA 2380 11:30 am | $80.00 charged to the card |
| cancel Main Cabin | Cancel page for 67SDAX | Double-click Cancel this trip | $224.00 issued as travel credit; 643 miles earned on this trip removed. |
| cancel First Class | Cancel page for CXFN4G | Double-click Cancel this trip | $781.00 back to your card; 3,487 miles earned on this trip removed. |
| change a cancelled trip | Change page for 67SDAX after cancelling | Look for a flight to choose | This trip is cancelled and cannot be changed. |
| book by card on a stale page | Booking page for Main Cabin on HWA 2771, Dec 18, loaded before an MCP booking | Choose card, Complete Purchase, Refresh, double-click Complete Purchase | Refused with the conflict message, typed details kept, then booked once (KP5XXZ) |
| flight status after a schedule change | Flight Status, after the HWA 2378 Dec 16 schedule change event | Enter 2378 and Dec 16, 2026, Check Status | Schedule changed: departs 9:10 pm, originally 5:55 pm |
| free change after an airline cancellation | Change page for KP5XXZ after the HWA 2771 cancellation event | Double-click Choose on HWA 8792 8:55 pm | Moved at no charge |
| account | Any page | Open Heronwing Miles | 4,981 miles, $224.00 travel credit, 31 activity rows |

Pages that need a real purchase, reservation or loyalty account on the
reference site (confirmation, change, cancel, account) have no layout pair;
the sequences above, tied to MCP state, are their evidence.

## Dataset coverage (`coverage.json`)

`node apps/heronwing/scripts/coverage.cjs` writes real and synthetic counts
per month and route, distinct dates, earliest and latest dates, and gaps for
the window 2025-01-01 to 2026-12-31, counted by scheduled local departure date
in America/New_York. `--check` compares with the committed file (a business
test runs it).

| Route | Source | Flights | Dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- |
| ATL to JFK | Real (Dec 2 to 3, 2026 crawl) | 353 | 29 | 2026-12-03 | 2026-12-31 |
| ATL to JFK | Synthetic (derived history) | 8,717 | 701 | 2025-01-01 | 2026-12-02 |
| JFK to ATL | Real | 42 | 3 | 2026-12-09 | 2026-12-23 |
| JFK to ATL | Synthetic (Wednesdays only) | 1,404 | 101 | 2025-01-01 | 2026-12-02 |

Outside the window: 36 real ATL to JFK flights on Jan 1 to 3, 2027. Gaps,
not synthesized: JFK to ATL on days other than Wednesday (625 dates, by
design, matching the real sample) and JFK to ATL on Wednesday, Dec 30, 2026
(after the crawl, not derived). ATL to JFK has no gap.

## Regeneration

`npm run history` in `apps/heronwing` rebuilds `dataset/history.json`
(not committed) from the real snapshot with the fixed seed; its SHA-256
`e2f92a351cdfeedd22a1a4483d88fa7d80798241a8ab023788ac7b2ad39da29f` is in
`dataset/history.sha256`, and the first business test rebuilds it twice and
compares the bytes.

## Layout (`layout/`)

Incomplete: five App pages are measured (`layout/candidate.json`), but no
reference page was opened from the build environment, so there is no
reference measurement and no layout score. Details in `layout/README.md`.

## Photographs

None are included. The hero photograph of the earlier version had no
recorded open license and was removed; the home page says "Photo not
included" where the photograph would be (`browser/01-home.png`). Only the App
logo and icon are self-made.
