# What the dataset covers

Written by `node scripts/coverage.cjs`; `--check` compares this file with the data. Dates are counted in **America/Chicago** from the time each record carries. The window is 2025-01-01 to 2026-12-31.

- **Before the clock** (2026-11-24): the records of the seed, `fixtures/minimal.json`.
- **After the clock**: the 67 events of `fixtures/schedules/late-2026.json`, 2026-11-24 to 2026-12-30. The counts below are read from the App's state after all of them were applied, so they are records and not a list of dates. Until its event is applied, a later record cannot be read.
- The account has something on **407 different days**, from 2025-01-02 to 2026-12-30. The longest time without anything is 8 days (2025-12-24 to 2026-01-02).

## By kind

| Record | Date field | In the seed | With the events | Different days | First | Last |
| --- | --- | --- | --- | --- | --- | --- |
| Orders | `orders[].placed_at` | 126 | 126 | 124 | 2025-01-06 | 2026-11-23 |
| Parcel scans | `orders[].parcels[].scans[].at` | 615 | 654 | 296 | 2025-01-08 | 2026-12-09 |
| Returns | `returns[].requested_at` | 8 | 8 | 8 | 2025-03-18 | 2026-11-19 |
| Problem reports | `claims[].opened_at` | 9 | 9 | 9 | 2025-03-11 | 2026-11-21 |
| Refunds | `refunds[].at` | 14 | 15 | 15 | 2025-04-01 | 2026-12-03 |
| Credit entries | `credits[].at` | 122 | 133 | 113 | 2025-01-15 | 2026-12-09 |
| Notices | `notices[].at` | 573 | 621 | 320 | 2025-01-06 | 2026-12-30 |
| Saved items | `saved[].saved_at` | 15 | 15 | 11 | 2026-02-12 | 2026-11-22 |
| Store sales | `sales[].starts_at` | 31 | 41 | 37 | 2025-01-02 | 2026-12-26 |
| Codes sent | `codes[].issued_at` | 6 | 7 | 7 | 2025-06-20 | 2026-12-02 |
| Reviews | `reviews.json [].date` | 1451 | 1451 | 530 | 2025-01-23 | 2026-11-18 |

No record is outside the window.

## By month

| Month | Orders | Parcel scans | Returns | Problem reports | Refunds | Credit entries | Notices | Saved items | Store sales | Codes sent | Reviews |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 4 | 16 | 0 | 0 | 0 | 3 | 14 | 0 | 2 | 0 | 5 |
| 2025-02 | 4 | 16 | 0 | 0 | 0 | 3 | 14 | 0 | 1 | 0 | 6 |
| 2025-03 | 9 | 53 | 1 | 2 | 0 | 9 | 46 | 0 | 1 | 0 | 12 |
| 2025-04 | 5 | 26 | 0 | 0 | 1 | 6 | 23 | 0 | 1 | 0 | 26 |
| 2025-05 | 5 | 31 | 1 | 0 | 0 | 6 | 26 | 0 | 1 | 0 | 26 |
| 2025-06 | 4 | 24 | 1 | 0 | 2 | 7 | 24 | 0 | 0 | 1 | 17 |
| 2025-07 | 3 | 12 | 0 | 0 | 0 | 2 | 11 | 0 | 1 | 0 | 35 |
| 2025-08 | 4 | 21 | 0 | 0 | 0 | 4 | 17 | 0 | 1 | 0 | 34 |
| 2025-09 | 6 | 24 | 0 | 1 | 2 | 4 | 25 | 0 | 1 | 0 | 50 |
| 2025-10 | 5 | 21 | 1 | 0 | 1 | 5 | 23 | 0 | 1 | 0 | 42 |
| 2025-11 | 7 | 21 | 0 | 0 | 0 | 4 | 21 | 0 | 4 | 0 | 52 |
| 2025-12 | 8 | 66 | 0 | 1 | 1 | 14 | 54 | 0 | 1 | 1 | 73 |
| 2026-01 | 4 | 16 | 1 | 0 | 0 | 3 | 17 | 0 | 1 | 0 | 77 |
| 2026-02 | 4 | 16 | 0 | 0 | 1 | 4 | 17 | 1 | 1 | 0 | 72 |
| 2026-03 | 6 | 30 | 0 | 1 | 3 | 7 | 29 | 0 | 1 | 0 | 68 |
| 2026-04 | 3 | 17 | 0 | 1 | 0 | 2 | 16 | 0 | 1 | 0 | 86 |
| 2026-05 | 7 | 35 | 1 | 0 | 1 | 6 | 31 | 1 | 2 | 0 | 114 |
| 2026-06 | 4 | 17 | 0 | 0 | 1 | 4 | 19 | 0 | 1 | 1 | 118 |
| 2026-07 | 3 | 25 | 0 | 1 | 0 | 5 | 20 | 0 | 1 | 0 | 107 |
| 2026-08 | 4 | 15 | 0 | 0 | 0 | 3 | 14 | 1 | 1 | 0 | 107 |
| 2026-09 | 4 | 26 | 1 | 1 | 1 | 6 | 26 | 2 | 1 | 1 | 120 |
| 2026-10 | 7 | 30 | 0 | 0 | 0 | 6 | 27 | 3 | 1 | 0 | 139 |
| 2026-11 | 16 | 73 | 1 | 1 | 0 | 13 | 78 | 7 | 11 | 2 | 65 |
| 2026-12 | 0 | 23 | 0 | 0 | 1 | 7 | 29 | 0 | 4 | 1 | 0 |

Months with no order: 2026-12. Returns, problem reports and codes are rare in one household and have empty months; that is not filled up.

## Real and synthetic

| Part | Records | Origin |
| --- | --- | --- |
| Products: title, brand, color, size, material, measurements, description | 695 products from 1549 source listings | Real, shortened: Amazon Berkeley Objects, CC BY 4.0 |
| Product pictures | 1846 | Real, made smaller: same source |
| Prices, the product's own | 35 | Real: the price of that product in Amazon Reviews 2023 |
| Prices, of a similar product | 747 | Real, but asked for a like product and not for this one: same source; each names the product it comes from |
| Ratings: average and number | 435 products | Real: same source. The other 260 products show the average of their written reviews, or none |
| Stock, sales and price changes over time | 2863 variants | Synthetic |
| Stores and their terms | 24 | Synthetic, written one by one |
| Written reviews | 1451 | Synthetic: no real review text is used |
| Orders, parcels, returns, reports, refunds, credit, notices, sales, codes, saved items | 1629 | Synthetic: replayed through the App's own tools and events |

The source listings carry no date and the prices and ratings are of 2023, so no real record is counted in a month above. Everything in the monthly table is synthetic.

## Known gaps

- The catalog is one state of the products. A product does not appear or disappear over the two years; its price and stock do change (228 variants differ from the catalog at the clock).
- A person who shops at 24 stores in this way is invented. No public source shows a private shopping history, so none was used.
- December 2026 has no new orders: an order is something the buyer does, so the schedule brings only what stores and carriers do (parcels, answers, refunds, sales, codes and messages).

## Can it be read?

`npm run test` applies the whole schedule and reads every order back. `tests/mcp.integration.cjs` does the same on the runtime over MCP. By hand, for example: `stallway.orders.list {"placed_from":"2025-03-01","placed_to":"2025-03-31"}` returns the 9 orders of March 2025.

## Files

| File | SHA-256 |
| --- | --- |
| `fixtures/minimal.json` | `1138227a1094adb12e620120d77e0f3acecebdbe4500f9af23881c5c94edb505` |
| `fixtures/schedules/late-2026.json` | `985209d54888ffbf6c9bf6f6dfcda30c9d586edd7b53db1f3dfd1932049398d3` |
| `data/catalog/products.json` | `cb1d24db7d7602d54654e95c3674d618f6d88b13aa364e8a865eda60c8ca3621` |
| `data/catalog/stores.json` | `35d8912c8438d2b2d53bc00384245f75583be4831c6812194e225af5a123d06f` |
| `data/catalog/reviews.json` | `057261ca74836b55a0585a6640ede22653457908e437ea92e534eb1d0ef208e8` |
| `data/sources/abo/products.json` | `699e04f969d72d504b0a9516bf5b6c699c606d2db2d1df0619f3d24c52c2b52a` |
| `data/sources/abo/pictures.json` | `adbcc79c59d4a38600aced1b8590e1690eb244b3c40994350a0f26466e0983d6` |
| `data/sources/amazon-2023/prices.json` | `9d9babb7c6acff13c491f0f760b0ae717eff9ef95ebc684132d2cfa0a93a94c6` |
