# Ironvale Rail web pages

The pages run on the shared PALE Web Host (`runtime/web/server.cjs`), declared
in `contribution/gui.json` (`pale.web` extension). From the repository root:

```sh
node runtime/web/server.cjs --app ironvale --registry apps/ironvale/registry.json
```

Open the printed access link. The Host serves `gui/index.html`,
`gui/src/app.js`, `gui/src/style.css` and the files in `gui/public/` (the
self-made logo and favicon), and forwards each call to the `ironvale.*` MCP
tools through its Agent connection. There is no copy of the dataset or of the
account in the page.

| Route | Page | Tools |
| --- | --- | --- |
| `#/` | Search (from, to, date, adults, children) and summary tiles | `catalog.get`, `account.get`, `bookings.list` |
| `#/results?from&to&date&adults&children` | Trains with every fare class in dollars and points, sold-out, delay and cancellation marks, previous and next day | `trains.search` |
| `#/checkout?train&fare&adults&children` | Passengers (saved travelers), contact, seat, payment (order from the preferences), promo code | `trains.search`, `bookings.create` |
| `#/confirmation?code` | Reservation number and trip | `bookings.list` |
| `#/trips?code&last` | Lookup by reservation number and last name, upcoming trips, past and cancelled trips | `bookings.list`, `bookings.find` |
| `#/trips/cancel?code` | Refund preview, then cancel | `bookings.cancel_preview`, `bookings.cancel` |
| `#/trips/change?code&date` | Other trains and classes with the fare difference | `trains.search`, `bookings.change` |
| `#/account` | Points and eVoucher balances, preferences, saved travelers, account activity | `account.get` |

Behaviour:

- Writes send the version of the last read and one request id per intended
  change. While a write runs every write button is disabled, so a double
  press makes one change. A stale page shows "This page changed since it was
  loaded" with a Refresh button and changes nothing.
- Every result and error shows in the status line under the header.
- Each navigation starts at the top of the page; reload, back, forward and
  direct links restore the same page.
- Pages show reservation numbers, names, dates, times and amounts only: no
  internal ids, train keys, field names or data source labels.
- Below 640 px wide, tables turn into stacked rows that wrap between words.
- Photographs: none are included (see `contribution/dataset.json`); the home
  page says "Photo not included" where the photograph would be.

`tests/browser.test.cjs` drives these pages in a real browser.
