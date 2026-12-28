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
| `#/` | Book a car: location, pickup and return date and time, driver's age (filled from the account holder); tiles for My Reservations, points and the location | `catalog.get`, `account.get`, `reservations.list` |
| `#/results?pd&pt&rd&rt&age&type&sort` | One card per car class: seats, bags, "Photo not included", Pay Now and Pay Later price per day and estimated total, Pay Now not offered, minimum age; filter by type (cars, SUVs, trucks, vans), sort by price | `cars.search` |
| `#/quote?...&cls&rate&ext&ad` | Itemized price details (base rate, Pay Now savings, each extra, Additional Driver, young driver fee, $1.59 fee, 12% tax, total, paid now or due at the counter, deposit hold, points); Pay Now or Pay Later; protections and extras; additional drivers by age | `cars.quote` |
| `#/checkout?...` | Driver (filled from the saved profile), additional driver names (saved drivers), card, cancellation terms for the rate type, Book Now | `cars.quote`, `reservations.create` |
| `#/confirmation?code` | Confirmation number, reservation and price details | `reservations.list` |
| `#/manage?code&last` | Lookup by confirmation number and last name, upcoming rentals with notices from vehicle changes and closures, past and cancelled rentals | `reservations.list`, `reservations.find` |
| `#/manage/modify?code&pd&pt&rd&rt&cls&review` | New dates, times and car; preview of the current and new total and the charge, refund or amount due; Confirm Changes | `reservations.modify_preview`, `reservations.modify` |
| `#/manage/cancel?code` | Prepaid amount, fee and refund, or no fee on Pay Later; Cancel Reservation | `reservations.cancel_preview`, `reservations.cancel` |
| `#/account` | Points balance, rental counts, preferences, drivers, points activity | `account.get` |

Behaviour:

- Writes send the version of the last read and one request id per intended
  change. While a write runs every write button is disabled, so a double
  press makes one change. A stale page shows "This page changed since it was
  loaded" with a Refresh button and changes nothing; the typed details stay.
- Text typed into a form is kept for that page: after a refresh, a reload, or
  a visit to another page and Back. Card number, expiration and security code
  are kept in memory only, never in browser storage. A search or lookup form
  starts empty once it has been sent; a checkout form is cleared when the
  reservation is made.
- Every result and error shows in the status line under the header, in plain
  words; a search error (for example a five-digit year) is shown above the
  search form, which stays on the page. A lost connection says so and changes
  nothing. Dates inside messages are written as on the pages.
- Each navigation starts at the top of the page; reload, back, forward and
  direct links restore the same page. Changing an extra or the rate type on
  the quote page updates the price in place.
- Pages show confirmation numbers, names, dates, times and amounts only: no
  internal ids, location codes, field names or data source labels.
- Below 640 px wide, tables turn into stacked rows and the rate columns into
  one column; text wraps only between words.
- Photographs: none are included (see `contribution/dataset.json`); each car
  class card and the home page say "Photo not included" where the photograph
  would be.

`tests/browser.test.cjs` drives these pages in a real browser.
