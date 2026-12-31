# Evidence index: Roadmere Car Rental

All evidence here was produced from this package on 2026-12-28 with Node.js
v22.23.5. Every count below comes from a command that can be rerun from the
repository root.

## Tests

| Command | What it checks | Result |
| --- | --- | --- |
| `node --test apps/roadmere/tests/business.test.cjs` (after `node apps/roadmere/scripts/build-history.cjs`; `npm test` in the package does both) | History build and hash, byte-identical rebuild, derived history rules (same-weekday class sets, joint rate ladder from one real date, no repeated ladder for a weekday in a month), all 482 crawled totals, price structure, grace period, fees, seeds, booking, modify and cancel previews equal to the outcomes, refusals, the three events with the swap acceptance row and refusal records, the brand and dash check over the package, the coverage report, the web page declaration; the review cases of Dec 30, 2026 (`tests/review.cases.cjs`: closure waiver, class rank label, completed status, expired card, swaps from the priced class, Managers Special text, class details) | 41 of 41 pass |
| `node apps/roadmere/examples/run.cjs` | The frequent renter's usual car for Dec 18 to 21 (ICAR on Pay Later), booked, previewed and cancelled | ok (`final_status` cancelled) |
| `node apps/roadmere/tests/browser.test.cjs` | The web pages in Google Chrome for Testing 158.0.8127.88 (Playwright 1.63.0) on the shared Web Host, every write checked in App state through a separate Infra connection | 77 of 77 checks pass (`browser/report.json`) |
| `node apps/roadmere/tests/browser-review.test.cjs` | The points of the review of Dec 30, 2026 in the same browser at 1280 x 800 and 390 x 844: Home parts and result card details, errors in view, the modify review in view, typed values used or applied, a lost answer, the closure waiver, picked up and completed rentals, refusal after a stale page until Refresh, kept checkout text and choices, past and cancelled details, expired card | 58 of 58 checks pass (`browser/review-report.json`) |
| `node apps/roadmere/scripts/coverage.cjs --check` | `coverage.json` is current | coverage ok |
| `npm run app:verify -- --app apps/roadmere` | Package verification on a copy of the package | passed, 45 of 45 checks |
| `npm run test:web` | Shared Web Host tests | 5 of 5 pass |
| `npm test` | Repository test stages | 22 of 22 stages pass |

`npm run test:browser` in the package runs both browser tests.

`npm run seeds:check` and `npm run contracts:check` in the package report
"Seeds are up to date." and "Contracts are up to date.".

## Coverage (`coverage.json`)

`scripts/coverage.cjs` counts class-day rows by pickup month and source at
Washington DC Union Station (`WAS-UNION`), Jan 1, 2025 to Dec 31, 2026,
America/New_York:

- Real (`dataset/snapshot.json`, crawled Dec 2 to 3, 2026): 242 rows on 22
  pickup dates (Dec 9 to 30, 2026), 11 classes, 240 Pay Now and 242 Pay Later
  totals (482), Pay Now not offered on 2 rows (Dec 22, 2026, two SUV classes).
- Synthetic (`dataset/history.json`, `roadmere-history` 1.0.0, seed
  `roadmere-history-2025`, derived from the real snapshot): 7,689 rows on 699
  pickup dates (Jan 1, 2025 to Nov 30, 2026), every month from January 2025
  to November 2026.
- Gaps: Dec 1 to 8, 2026 and Dec 31, 2026 have no rates. They were not
  crawled and are not generated; search returns no cars there. No further
  data was collected for this version, so no robots or terms check was
  needed.

The provenance label (real or synthetic) is kept per record in the data and
in this report; the web pages never show it.

## Browser evidence (`browser/`)

`browser/report.json` lists every check and the ordered sequences below.
Pictures `browser/01-home.png` to `browser/14-results-phone.png` were taken during that run
(1440 x 900, and 390 x 844 for the phone pictures). Seed: the frequent renter
(Jordan Hale, `fixtures/seed-frequent.json`) at 2026-12-01 09:00
America/New_York; the rate change, closure and vehicle swap events move the
virtual clock to Dec 3 and Dec 5.

Every write control is double-clicked in the test (Book Now for Pay Later and
for Pay Now, Confirm Changes, Cancel Reservation twice; the lookup button
too) and makes one change. The test also checks: each navigation starts at
the top of the page; every result and error is shown in the status line;
reload, back and forward keep the page; typed text is kept after a visit to
another page and Back, and after a stale conflict and Refresh; a reservation
made over MCP shows in My Reservations; a stale page is refused with a
Refresh button and nothing changes; a rate change, a location closure and a
vehicle swap sent by Infra show in search and on the reservations; Pay Now
not offered is shown on the results and the quote; a five-digit year, a
driver under 20 and a date with no rates give readable messages and keep the
page; every car class shows "Photo not included"; no internal ids, field
names, raw dates, location codes or data source labels appear on any page;
no horizontal scroll at 390 px and tables wrap only between words; the
favicon and logo load; no console errors; no request leaves the local Host
and the page never loads the dataset files.

| Workflow | Start | Action | Result |
| --- | --- | --- | --- |
| search to booking, Pay Later with an extra | Home, frequent renter | Dates Dec 18 to 21, View Vehicles, Pay Later on Medium Sedan, add GPS Navigation, Continue to Checkout, enter a card, double-click Book Now | Confirmation W868256589: $270.58 due at the counter |
| Pay Now not offered | Results Dec 22 to 25, SUVs | Look for Pay Now on the two 2WD SUV classes | Pay Now is not offered for these dates; Pay Later only |
| search to booking, Pay Now | Results Dec 22 to 25, SUVs | Pay Now on Midsize SUV 2WD, Continue to Checkout, enter a card, double-click Book Now | Confirmation G361689632: $328.67 paid by card |
| find a reservation (wrong last name) | My Reservations | Enter W868256589 and Nobody, Find Reservation | No reservation matches that confirmation number and last name. |
| find a reservation | My Reservations | Enter w868256589 and hale, double-click Find Reservation | The reservation W868256589 |
| modify | Modify page for W868256589 | Return date Dec 22, Review Changes, double-click Confirm Changes | Reservation W868256589 changed. $360.18 is due at the counter. |
| rate change shown in search | Results Dec 26, after a rate change event | Read the Medium Sedan prices | $250.00 Pay Now, $265.00 Pay Later |
| cancel Pay Now | Cancel page for G361689632 on Dec 3 | Double-click Cancel Reservation | Reservation G361689632 cancelled. Cancellation fee $100.00. $228.67 back to the card ending 1111. |
| modify a cancelled reservation | Modify page for G361689632 | Look for the change form | This reservation is cancelled and cannot be changed. |
| book on a stale page | Checkout for Medium Sedan Pay Now Dec 27, loaded before an MCP booking | Book Now, Refresh, double-click Book Now | Refused with the conflict message, typed details kept, then booked once (N883319635) |
| closed location | Results Dec 27, after a closure event | Search Dec 27 to 29 | Washington DC Union Station is closed from Dec 27, 2026, 12:00 AM until Dec 28, 2026, 12:00 AM (water main repair). Choose a pickup and return outside that time. |
| cancel inside a closure | Cancel page for N883319635 after the closure event | Double-click Cancel Reservation | Cancelled with no fee; full prepaid amount back to the card |
| account | Any page | Open Roadmere Rewards | 4,109 points, 28 activity rows |

Pages that need a real reservation or loyalty account on the reference site
(confirmation, modify, cancel, account) have no layout pair; the sequences
above, tied to MCP state, are their evidence.

## Layout (`layout/`)

Only the App side is measured; no reference page was opened and no score is
claimed. See `layout/README.md`. The two carried-over reference captures the
plan calls verified (home and search, results) are kept for manual review;
the other earlier captures were removed.
