# Evaluation data: sources and coverage

The delivered data is three households in [examples/evaluation](../../examples/evaluation), each with the full catalogue and its own history from 2025-01-01 to 2026-12-31. `fixtures/minimal.json` is a small smoke fixture and is not counted here.

## Reproduce

From the repository root:

```sh
npm --prefix apps/lifedepot run check
```

This regenerates the data in memory and compares it with the committed files, validates each household against the schema and the App's rules, and rewrites [coverage.json](coverage.json). It also checks that every order line was sold at that month's price, that every refund fits what was paid, that no history falls on or after the starting clock, and that every product has its own photo.

## Coverage

Dates are calendar dates in the store's time zone: `America/New_York` for Okafor and Raman, `America/Chicago` for Kowalski. Orders and receipts count by `placed_at`, returns by `started_at` and rentals by `start`. A date with several records counts once. Rentals that start after the cut-off are left out.

| Household | Purchases | Returns | Rentals counted | First date | Last date | Distinct dates |
| --- | --- | --- | --- | --- | --- | --- |
| Okafor | 47 | 4 | 4 of 5 | 2025-01-11 | 2026-12-31 | 55 |
| Raman | 43 | 6 | 5 of 6 | 2025-01-05 | 2026-12-29 | 51 |
| Kowalski | 47 | 4 | 7 of 7 | 2025-01-14 | 2026-12-30 | 57 |

Every household has at least one purchase in each of the 24 months, so there is no empty month. Monthly counts are in `coverage.json`. No single household reaches the 300 distinct dates recommended for a Task's history; a Task that needs more has to add other sources.

## What is real

| Records | Label | Source |
| --- | --- | --- |
| 90 ENERGY STAR products | `mixed` | Real brand, model and specifications, retrieved 2026-12-30 from [data.energystar.gov](https://data.energystar.gov). Each record's dataset address is in [energy-star.json](../../scripts/sources/energy-star.json). Price, stock and description are synthetic. |
| 139 other products | `synthetic` | Written for this App with invented brands |
| Monthly prices | Synthetic levels, real movement | Eight Consumer Price Index series from the [Bureau of Labor Statistics](https://api.bls.gov/publicAPI/v2/timeseries/data/), 2025-01 to 2026-11, retrieved 2026-12-30. October 2025 was not published and is interpolated. |
| 4 stores | `mixed` | Real towns and maps; names, street addresses, phones, hours and fees are invented |
| 41 rental units, all orders, receipts, returns, rentals, lists and reviews | `synthetic` | Household timelines in [scripts/households](../../scripts/households), replayed through the App |

The real data from around November 2026 is the ENERGY STAR extract and the November 2026 price index. No customer record is real, and none should be read as an observed purchase.

## Pictures

- **Product photos:** one per product family and per rental type, none repeated. Author, licence, source page and original hash are in [gui/credits.json](../../gui/credits.json) and on the store's Credits page. Only public domain, CC0 and CC BY photos are used. They show similar items, and each product page says so.
- **Store maps:** U.S. Geological Survey, The National Map (public domain). No OpenStreetMap tiles are stored.

## Prices

See [price-sources.md](price-sources.md) for why price levels are synthetic.
