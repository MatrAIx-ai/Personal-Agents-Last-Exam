# Evidence index

Verified on 2026-12-30 in the PR checkout (head 620e7f1 plus the review-fix working tree, Stage D), Node v22.23.5,
commands from the repository root:

| Command | Result |
| --- | --- |
| `node --test apps/hyott/tests/*.test.cjs` | 53 tests, 53 pass, 0 fail (18 business, 13 booking, 4 event cases, 10 import audit, 7 history; the browser test file counts as 1) |
| `npm run app:verify -- --app apps/hyott` | `passed: true`, 47 checks passed, 0 failed (business and event-example stages passed) |
| `node apps/hyott/tests/browser.test.cjs` | `PASS 61 browser checks` (Playwright 1.56.1 with Google Chrome for Testing 158.0.8127.88, headless, 1440 x 900 and 390 x 844). Screenshots and `report.json`: `browser/` |
| `node apps/hyott/scripts/build-contracts.cjs --check` | Contracts are up to date. |
| `node apps/hyott/scripts/coverage.cjs --check` | 8562 real records; OK: coverage.json matches the dataset and seeds |
| `node apps/hyott/scripts/import-crawl.cjs --crawl <crawl dir> --check` | Dataset matches a fresh import. (needs the crawl files, which are not in the package; the cited lines are shipped in `dataset/source-lines.json.gz`) |
| Layout comparison (`layout/`) | No reference, no score: 8 App pages measured (home, results, results map view, property, checkout, manage, account, program); reference pages not captured (hyatt.com not reachable from this environment), so no pair is scored. See `layout/README.md` |

## Web Host pages and browser acceptance

`node runtime/web/server.cjs --app hyott --registry apps/hyott/registry.json --run web-demo` serves the pages;
every value comes from a Hyott MCP read and every change is a Hyott MCP write (routes and files in
`../gui/README.md`). `tests/browser.test.cjs` clicks real controls and checks each write in App state through a
separate Infra MCP connection. It also checks reload, back, phone width, no page errors, no request leaving the
local Host and that the page never loads the dataset files.

Ordered start / action / result sequences (from `browser/report.json`, run clock Thu, Jan 7, 2027, 09:00 Chicago,
generated member Marcus Bell; the last sequence moves the clock to Mon, Feb 1, 2027 with the Infra `env.advance_time`):

| # | Workflow | Start | Action | Result |
| --- | --- | --- | --- | --- |
| 1 | search | Home | Destination Chicago, check-in Jan 13, 2027, Search | 9 results |
| 2 | filters | Results, New York City, Feb 10, 2027 | Brand Hyott Place (12), then Award category 4 and Available only | 12, then 8, then 7 hotels, each list equal to the MCP search |
| 3 | map view | Results, New York City, Feb 10, 2027 | Map | USGS basemap with 2 numbered hotel markers (the hotels with a recorded location) and the city center; clicking a marker opens its hotel |
| 4 | zero-supply city | Results | Search Little Rock, Jan 13 | The reference site returned no properties for Little Rock, AR on every sampled date (real search outcome, recorded by the crawl). There is no Hyott property in this city. |
| 5 | points unavailable | Property page, Albuquerque Uptown, Jan 16 | Open rates | Points: The rates page showed points as unavailable for this date (re-tested by the crawl), although the search list showed 6,000 points. |
| 6 | book with cash | Property page, Jan 13 | Member Rate Select, card last 4, Book now | reservation HY80074284, $113, Member Rate |
| 7 | book with Points + Cash | Property page | Points + Cash, Book with points | reservation HY32966204, 2,250 pts + $70 |
| 8 | book with points | Property page | Free Night Award, Book with points | reservation HY17858857, 4,500 pts |
| 9 | lookup with wrong last name | Manage reservations | Confirmation HY80074284, last name Smith | No reservation matches that confirmation number and last name. |
| 10 | modify | Change reservation | Rate plan Standard Rate, Preview, Confirm change | $139, difference +$26, same confirmation number |
| 11 | stale version | Cancel page loaded before another change | Cancel this reservation | This page changed since it was loaded. Refresh the page before trying again. |
| 12 | cancel | Cancel reservation (points stay) | Cancel this reservation | cancelled, 4,500 points returned |
| 13 | closed property | Reservation flagged by hyott.property.closed | Move to Hyott Centric The Loop Chicago, Preview, Confirm | moved at $113 (booked total) |
| 14 | booking form errors | Review & book | Last name of spaces, empty email, card "12a4", Book now | Enter a last name. / Enter an email address, for example name@example.com. / Enter the last 4 digits of the card (numbers only). |
| 15 | lost connection and retry | Review & book | Book now with the connection cut, then Book now again | one reservation HY67056434; message "Your stay is booked." kept |
| 16 | modify preview binding | Change reservation | Preview Standard Rate, change date to Mar 31 (preview removed), Member Rate, Preview, Confirm | saved 2027-03-31, Member Rate, $246, as previewed |
| 17 | change room | Change reservation, Hyott Regency Boston, Feb 10 | Room 2 Queen, Member Rate, Preview, Confirm | room 2 Queen, $201 |
| 18 | clock passes the stay | Clock 2027-02-01 (Infra advance_time) | Open My Account, then Search from home | stay HY80074284 completed, points posted; search date 2027-02-10 |

Also checked in the same run (61 checks): an unsampled date lists the sampled dates instead of inventing
rates; the booked confirmation survives a reload; the Points + Cash and points bookings deduct points in the ledger;
an independent MCP write by another client shows after Refresh; a `hyott.property.closed` Infra event marks the
property closed in results and flags the affected reservation; the account balance equals App state; back
navigation. For the review of PR #651: each wrong booking field is named next to it and the message is in view at
1280 px; a refused Confirm change is explained next to its button, in view; a cut connection says the result is
not known and the retry books once; success messages stay on the page; changing the form removes the preview and
Confirm saves exactly the previewed change; the room can be changed where several room types were recorded; Back
returns to the same place in a 57-hotel list; a 4.5 rating shows four and a half stars; no tool name or event id in
page texts; after the clock passes check-out the stay reads as completed with its points posted, cannot be
cancelled, and the next write stores it; the search form is prefilled with a future date; no word or number splits
at 390 px on My Account and Hyott Rewards. For review points #10 and #11: the home page shows 80 destination
cards, each with its own picture (the city's map while no photo is bundled); each result shows its bundled photo or
"No photo", and photos of a city say "City view"; every bundled photo has author, licence and source; the brand,
award category and Available only filters list exactly what the MCP search returns for the same filters, and Clear
filters restores the list; the map view shows the city's USGS basemap with one numbered marker per hotel that has a
recorded location, inside the map and none covering another, and a marker opens its hotel; the property page shows
the location map and the photo credit or "No photo"; the credits page lists every bundled photo and the map source.
The only browser console error is the request the test cuts on purpose.

Screenshots (`browser/`): 01 home, 02 results chicago, 03 results filters, 04 results map, 05 little rock zero, 06 points unavailable, 07 property rates, 08 checkout, 09 confirmation, 10 manage, 11 modify preview, 12 stale conflict, 13 closed property, 14 account, 15 checkout field errors, 16 checkout connection lost, 17 modify refused in view, 18 results phone, 19 stay completed, 20 account phone.

Not built: Mail confirmation (deferred by the proposal), multi-night stays (refused: rates exist only per sampled
night). Hotel photos: the pipeline and the selection are in place (`../scripts/collect-photos.cjs`,
`../scripts/photo-selection.json`, `../scripts/build-photos.cjs`), but no photo is bundled yet: Wikimedia refused
the image downloads from this environment under its robot policy (HTTP 429), so every hotel slot reads "No photo"
and the home cards show each city's map. Hotel locations on the maps: 23 hotels (from their Commons categories);
the others are listed by distance.

## Data coverage: real and generated by month

From `../dataset/coverage.json` (`node apps/hyott/scripts/coverage.cjs`). Real columns count crawled property-night
records by stay month. Filled columns count the nights of the filled nightly history (`../dataset/history.json`,
label `filled`, generator `hyott-history` 2.0.0, seed `hyott-history-2026-12`) by stay month and series; each
filled night carries one real figure of the same property, only the night it sits on is generated. Generated
columns count seeded past stays by check-in month and points ledger entries by month. Real and filled never share
a month: real records are stay dates Dec 2026 to Mar 2027, the filled history ends Nov 2026.

| Month | Real records | Bookable | Unavailable | Temp. unavailable | Opening | Points bookable | Points not recorded | Points unavailable | Filled nights | Filled Member Rate | Filled Standard Rate | Filled points | Filled Points + Cash | Generated stays | Generated ledger |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 61,364 | 16,273 | 16,582 | 17,216 | 11,293 | 1 | 4 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 55,636 | 14,756 | 15,036 | 15,608 | 10,236 | 1 | 1 |
| 2025-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 61,364 | 16,273 | 16,582 | 17,216 | 11,293 | 1 | 1 |
| 2025-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 60,542 | 16,066 | 16,370 | 16,980 | 11,126 | 1 | 2 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 59,733 | 15,825 | 16,127 | 16,766 | 11,015 | 3 | 3 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 60,542 | 16,066 | 16,370 | 16,980 | 11,126 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 62,995 | 16,721 | 17,037 | 17,666 | 11,571 | 4 | 4 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 59,733 | 15,825 | 16,127 | 16,766 | 11,015 | 1 | 2 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 60,542 | 16,066 | 16,370 | 16,980 | 11,126 | 3 | 3 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 61,364 | 16,273 | 16,582 | 17,216 | 11,293 | 1 | 1 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 58,911 | 15,618 | 15,915 | 16,530 | 10,848 | 0 | 0 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 62,995 | 16,721 | 17,037 | 17,666 | 11,571 | 2 | 2 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 59,733 | 15,825 | 16,127 | 16,766 | 11,015 | 1 | 1 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 55,636 | 14,756 | 15,036 | 15,608 | 10,236 | 1 | 2 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 62,995 | 16,721 | 17,037 | 17,666 | 11,571 | 1 | 1 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 60,542 | 16,066 | 16,370 | 16,980 | 11,126 | 0 | 0 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 59,733 | 15,825 | 16,127 | 16,766 | 11,015 | 2 | 2 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 60,542 | 16,066 | 16,370 | 16,980 | 11,126 | 3 | 2 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 61,364 | 16,273 | 16,582 | 17,216 | 11,293 | 4 | 4 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 61,364 | 16,273 | 16,582 | 17,216 | 11,293 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 60,542 | 16,066 | 16,370 | 16,980 | 11,126 | 3 | 2 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 59,733 | 15,825 | 16,127 | 16,766 | 11,015 | 1 | 2 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 60,542 | 16,066 | 16,370 | 16,980 | 11,126 | 0 | 0 |
| 2026-12 | 1,450 | 1,334 | 87 | 20 | 9 | 971 | 424 | 55 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2027-01 | 1,983 | 1,820 | 132 | 18 | 13 | 1,454 | 421 | 108 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2027-02 | 2,259 | 2,068 | 152 | 18 | 21 | 1,262 | 925 | 72 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2027-03 | 2,870 | 2,635 | 196 | 15 | 24 | 1,772 | 797 | 301 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Totals. Real: 8,562 records over 790 properties in 80 cities; record level rates 6,313, list only 2,210, full
(room types) 39; from the city's own list 8,255, from the site's nearby fallback list 307; every record labelled
`real` with source file and lines. Filled: 1,388,447 nights over 730 properties (Member Rate 368,245, Standard Rate 375,233,
points 389,514, Points + Cash 255,455), every one labelled `filled` and naming the real records its value came from.
Generated: 4 accounts (3 full seeds and the minimal one), 4 guest profiles, 34 past stays, 39 ledger entries.
Generated or filled unavailable states: 0.

Gaps by name: Little Rock, AR returned zero properties on every sampled date (real, kept as zero supply); Dayton,
Shreveport and Syracuse have only fallback-list results (no property in the city's own list); zero-result dates
in Jackson (Feb 6, 13, 17, 2027), Omaha (Feb 6, 2027) and Raleigh-Durham (Dec 16, 2026). Nights from Dec 2026 on
other than the sampled Wednesdays and Saturdays have no rates and are refused. Filled nights have a gap where the
property has no real figure for that series and weekday class. Taxes were not recorded.

## Scenario events

`tests/events.test.cjs` and the app:verify event checks: `hyott.rate.changed` applies only to a night recorded as
bookable, `hyott.property.closed` flags upcoming reservations (cancel in full or move at the booked total, shown in
the browser run), `hyott.award.category_changed` reprices later nights on the captured award chart. All three are
labelled origin `scenario` in a run overlay; `dataset/*.json` never changes.
