# Roadmere Car Rental web pages

The pages run on the shared PALE Web Host (`runtime/web/server.cjs`), declared
in `contribution/gui.json` (`pale.web` extension). From the repository root:

```sh
node runtime/web/server.cjs --app roadmere --registry apps/roadmere/registry.json
```

Open the printed access link. The Host serves `gui/index.html`,
`gui/src/app.js`, `gui/src/style.css` and the files in `gui/public/` (the
self-made logo and favicon), and forwards each call to the `roadmere.*` MCP
tools through its Agent connection. There is no copy of the dataset or of the
account in the page.

| Route | Page | Tools |
| --- | --- | --- |
| `#/` | Photo hero with the search panel (location, pickup and return date and time, driver's age filled from the account holder); three offers with a car photo each; "Already booked?" with a lookup by confirmation number and last name; the location; photo credits | `catalog.get`, `account.get`, `reservations.list` |
| `#/results?pd&pt&rd&rt&age&type&sort` | One card per car class: photo, seats, bags, transmission, drive type where the class name states it, fuel and mileage where the verified capture shows them, Pay Now and Pay Later price per day and estimated total, Pay Now not offered, minimum age; filter by type (cars, SUVs, trucks, vans), sort by price | `cars.search` |
| `#/quote?...&cls&rate&ext&ad` | Itemized price details (base rate, Pay Now savings, each extra, Additional Driver, young driver fee, $1.59 fee, 12% tax, total, paid now or due at the counter, deposit hold, points); Pay Now or Pay Later; protections and extras; additional drivers by age | `cars.quote` |
| `#/checkout?...` | Driver (filled from the saved profile), additional driver names (saved drivers), card, cancellation terms for the rate type, Book Now | `cars.quote`, `reservations.create` |
| `#/confirmation?code` | Details of any reservation (also past and cancelled ones, opened from My Reservations): title by status (reserved, in progress, completed, cancelled), drivers, price lines, adjustment, cancellation fee and refund | `reservations.list` |
| `#/manage?code&last` | Lookup by confirmation number and last name, rentals picked up and not yet returned, upcoming rentals with notices from vehicle changes and closures, past and cancelled rentals with drivers, fee and refund, each opening its details | `reservations.list`, `reservations.find` |
| `#/manage/modify?code&pd&pt&rd&rt&cls&review` | New dates, times and car; preview of the current and new total and the charge, refund or amount due; Confirm Changes | `reservations.modify_preview`, `reservations.modify` |
| `#/manage/cancel?code` | Prepaid amount, fee and refund, or no fee on Pay Later; Cancel Reservation | `reservations.cancel_preview`, `reservations.cancel` |
| `#/account` | Points balance, rental counts, preferences, drivers, points activity | `account.get` |

Behaviour:

- Writes send the version of the last read and one request id per intended
  change. While a write runs every write button is disabled, so a double
  press makes one change. A stale page shows "This page changed since it was
  loaded" with a Refresh button and changes nothing; every later press is
  refused until Refresh (or another page) shows the current amounts. The
  page never takes a new version from a refusal.
- A lost answer says the result is not known yet and links to My
  Reservations. The request is kept in memory for those exact details, so
  pressing the same button again, also after visiting another page, sends
  the same request and the change is never made twice.
- Text typed into a form is kept for that page: after a refresh, a reload, or
  a visit to another page and Back. The checkout keeps one draft, so "Change
  extras or payment" and "Change vehicle" bring the typed name, phone and
  card back. Card number, expiration and security code are kept in memory
  only, never in browser storage. A search or lookup form starts empty once
  it has been sent; a checkout form is cleared when the reservation is made.
- Typed values are used or must be applied: a changed driver age is applied
  when the field is left, and Continue to Checkout applies a typed age first
  and shows the new price; ticking an extra keeps the typed age. On Modify,
  changing a field after Review Changes hides Confirm Changes until the new
  details are reviewed; Confirm sends exactly the reviewed details.
- "Change vehicle" keeps the extras and additional drivers, and the results
  page says so.
- Every error is shown next to the control that caused it and scrolled into
  view, and repeated in the status line. Review Changes brings the preview
  with its amount and Confirm Changes, or the refusal, into view.
- A confirmed rental whose pickup time has passed shows as "Picked up"; one
  whose return time has passed is completed (also in the tools).
- An expired card is refused before sending and by the tool; the typed text
  stays.
- Each navigation starts at the top of the page; reload, back, forward and
  direct links restore the same page.
- Pages show confirmation numbers, names, dates, times and amounts only: no
  internal ids, location codes, field names or data source labels.
- Below 640 px wide, tables turn into stacked rows and the rate columns into
  one column; text wraps only between words.
- Photographs: from `gui/public/photos/photos.json` (see
  `assets/README.md`); a class without a bundled photo says "Photo not
  included".

`tests/browser.test.cjs` and `tests/browser-review.test.cjs` drive these pages in a real browser.
