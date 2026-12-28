# Evidence index: Ironvale Rail

All evidence here was produced from this package on 2026-12-28. Every count
below comes from a command that can be rerun from the repository root.

## Tests

| Command | What it checks | Result |
| --- | --- | --- |
| `node --test apps/ironvale/tests/business.test.cjs` | History build and hash, derived history rules (weekday timetable, joint fare draw, no repeated sets), real snapshot search, seeds, booking, cancel preview equal to the refund, change settlement, refusals, events, brand and dash check over the package (this folder included), coverage report | 28 of 28 pass |
| `node --test apps/ironvale/tests/runtime.test.cjs` | The App on the repository runtime Core: stale version, duplicate request, idempotency conflict, events, loading every seed | 1 of 1 pass |
| `node apps/ironvale/examples/run.cjs` | The commuter books the usual train, previews and cancels | ok |
| `node apps/ironvale/tests/browser.test.cjs` | The web pages in Google Chrome on the shared Web Host, every write checked in App state through a separate Infra connection | 59 of 59 checks pass (`browser/report.json`) |
| `npm run app:verify -- --app apps/ironvale` | Package verification on a copy of the package | passed |

## Browser evidence (`browser/`)

`browser/report.json` lists every check and the ordered sequences below.
Pictures `browser/01-home.png` to `browser/13-results-phone.png` were taken
during that run (1440 x 900, and 390 x 844 for the phone pictures).

Every write control is double-clicked in the test (Book trip, Choose on the
change page, Cancel this trip; the lookup button too) and makes one change. The test also
checks: each navigation starts at the top of the page; every result and error
is shown in the status line; reload, back and forward keep the page; a
booking made over MCP shows after reload; a stale page is refused with a
Refresh button and nothing changes; delay and operator cancellation events
show on the trips; no internal ids, train keys, field names or data source
labels appear on any page; no horizontal scroll at 390 px and tables wrap
only between words; the favicon and logo load; no console errors; no request
leaves the local Host and the page never loads the dataset files.

| Workflow | Start | Action | Result |
| --- | --- | --- | --- |
| book the usual train | Home, commuter seed | Search Dec 18, choose Business on 2103, keep eVoucher, double-click Book trip | Reservation FV8T3N, eVoucher $78.00 |
| find a reservation (wrong last name) | My Trips | Enter the code and Nobody | No reservation matches that reservation number and last name. |
| find a reservation | My Trips | Enter the code and Avery, double-click Find Trip | The trip FV8T3N |
| change train | Change page for FV8T3N | Double-click Choose on Business 2101 5:10 AM | $16.00 returned to the eVoucher |
| cancel | Cancel page for FV8T3N | Double-click Cancel this trip | $62.00 back to your eVoucher balance; 124 points earned on this trip removed. |
| insufficient points | Checkout for Private Rooms on the 6:03 AM Multiple Trains, Dec 18 | Choose points, Book trip | Not enough Ironvale Rewards points: this trip needs 17,280 points and your balance is 11,148. |
| book with points | Results Dec 18 | Coach on train 111, choose points, double-click Book trip | Reservation YW8RFM, 2,952 points |
| sold-out fare | Results Dec 6 | Look for a link on a sold-out fare | Shown as Sold out, no link |
| book by card on a stale page | Checkout for 111 Coach, Dec 23, loaded before an MCP booking | Choose card, Book trip, Refresh, double-click Book trip | Refused with the conflict message, then booked once by card |
| operator cancellation | My Trips after the train 111 cancellation event | Cancel trip, double-click Cancel this trip | Train cancelled by Ironvale Rail: full refund to your original payment method; $116.00 back to your card; 232 points earned on this trip removed. |
| account | Any page | Open Ironvale Rewards | 8,474 points, $116.00 eVoucher, 58 activity rows |

## Dataset coverage (`coverage.json`)

`node apps/ironvale/scripts/coverage.cjs` writes real and synthetic counts per
month, distinct dates, earliest and latest dates, and gaps for the window
2025-01-01 to 2026-12-31 (America/New_York travel dates).

| Source | Trains | Fare offers | Sold out | Dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- | --- |
| Real (Dec 2, 2026 crawl) | 862 | 1,735 | 30 | 20 | 2026-12-02 | 2026-12-29 |
| Synthetic (derived history) | 30,355 | 61,010 | 963 | 699 | 2025-01-01 | 2026-11-30 |

Gaps, not synthesized: the 11 December 2026 dates the crawl did not return
(Dec 1, 3, 10, 14, 19 to 22, 24, 30, 31), and January 2027: the 298 real
January 2027 records named in the plan are not in this repository and are
not loaded, so no 2027 travel date has trains.

## Layout (`layout/`)

Incomplete: four App pages are measured (`layout/candidate.json`), but no
reference page could be opened (HTTP 403 on 2026-12-28), so no layout score
is claimed. Details in `layout/README.md`.

## Photographs

None are included. The earlier photographs were removed and licensed
replacements are not in the package; the home page says "Photo not
included" where the photograph would be (`browser/01-home.png`).
