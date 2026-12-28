# Heronwing Airways web pages

The pages run on the shared PALE Web Host (`runtime/web/server.cjs`), declared
in `contribution/gui.json` (`pale.web` extension). From the repository root:

```sh
node runtime/web/server.cjs --app heronwing --registry apps/heronwing/registry.json
```

Open the printed access link. The Host serves `gui/index.html`,
`gui/src/app.js`, `gui/src/style.css` and the files in `gui/public/` (the
self-made logo and favicon), and forwards each call to the `heronwing.*` MCP
tools through its Agent connection. There is no copy of the dataset or of the
account in the page.

| Route | Page | Tools |
| --- | --- | --- |
| `#/` | Book a trip: one way or round trip, from, to, dates, adults, children, refundable fares only; tiles for My Trips, miles and Flight Status | `catalog.get`, `account.get`, `bookings.list` |
| `#/results?trip&from&to&date&ret&adults&children` | Flight cards with the fare grid by cabin (Main Cabin, Extra Legroom, First Class): price per adult, total for the party, miles price, seats left, sold out, schedule change and cancellation marks; previous and next day; a round trip picks the departing flight, then the return | `flights.search` |
| `#/book?...` | Trip summary with the price per traveler and the total, passengers (saved travelers), contact, payment in the order of the preferences (card, travel credit then card, miles) | `flights.search`, `bookings.create` |
| `#/confirmation?code` | Confirmation number and trip | `bookings.list` |
| `#/trips?code&last` | Lookup by confirmation number and last name, upcoming trips with notices from schedule changes and cancellations, past and cancelled trips | `bookings.list`, `bookings.find` |
| `#/trips/change?code&seg&date` | Flight to change (departing or return), other flights in the same cabin with the fare difference, card for a difference, free change after a disruption | `bookings.change_options`, `bookings.change` |
| `#/trips/cancel?code` | Refund preview by flight, then cancel | `bookings.cancel_preview`, `bookings.cancel` |
| `#/status?mode&flight&from&to&date` | Flight Status by flight number or by route: scheduled times, schedule change with the original times, cancellation | `flights.status`, `flights.search` |
| `#/account` | Miles and travel credit balances, preferences, saved travelers, account activity | `account.get` |

Behaviour:

- Writes send the version of the last read and one request id per intended
  change. While a write runs every write button is disabled, so a double
  press makes one change. A stale page shows "This page changed since it was
  loaded" with a Refresh button and changes nothing; the typed details stay.
- Text typed into a form is kept for that page: after a refresh, a reload, or
  a visit to another page and Back. Card number, expiration and security code
  are kept in memory only, never in browser storage. A search or lookup form
  starts empty once it has been sent; a booking form is cleared when the
  booking is made.
- Every result and error shows in the status line under the header, in plain
  words; a filter error (for example a five-digit year) is shown above the
  search form, which stays on the page. A lost connection says so and changes
  nothing.
- Each navigation starts at the top of the page; reload, back, forward and
  direct links restore the same page.
- Pages show confirmation numbers, names, dates, times and amounts only: no
  internal ids, flight keys, field names or data source labels.
- Below 640 px wide, tables turn into stacked rows and the fare grid into one
  column; text wraps only between words.
- Photographs: none are included (see `contribution/dataset.json`); the home
  page says "Photo not included" where the photograph would be.

`tests/browser.test.cjs` drives these pages in a real browser.
