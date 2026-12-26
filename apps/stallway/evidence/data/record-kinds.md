# Which records are real

| Kind | In the seed | In the package | Real or invented | Date |
| --- | --- | --- | --- | --- |
| Products and pictures | No, only referred to | `data/catalog`, `gui/public/pics` | **Real** facts and pictures; the assignment to a store is invented | The source gives none |
| State sales tax rates, federal holidays, postal service times and send-by dates | No, used by the rules | `data/sources/public-facts-2026.json` | **Real**, with address, date read and page hash | Midyear 2026, all of 2026, September and December 2026 |
| Stores, terms, prices, stock, reviews | Changes only | `data/catalog` | Invented | Reviews 2025-01 to 2026-11 |
| Account, orders, parcels, returns, reports, refunds, credit, notices | Yes | `fixtures/minimal.json` | Invented | 2025-01 to 2026-11-24 |
| What stores and carriers do later | As events | `fixtures/schedules/late-2026.json` | Invented | 2026-11-24 to 2026-12-30 |

## The anchor in 2026, and its limits

The guide asks for real source data from around November 2026 as an anchor. This package has:

- **Public facts of 2026** from the Tax Foundation, the U.S. Office of Personnel Management and the U.S. Postal Service. A test checks that the tax of all 51 places, the holidays and the delivery times of the invented stores agree with them.
- **Real product facts and pictures without a date.** The source does not say when a listing was written, so none is counted as November 2026.

It does **not** have real prices, stock, reviews or orders of November 2026. Orders belong to a private account and are invented for that reason. Prices, stock and reviews are public, but the open source has none, and the terms of real stores do not allow taking them. They are invented and labelled so.

The optional `env-real-data` check reads seed files. The real part of this package is outside the seed, so it was not run.

## How to trace a product

1. `data/catalog/products.json`: take the product's pictures, for example `halden-fir-00-a.webp`.
2. `data/sources/abo/pictures.json`: the same file name gives the source item ID, picture ID, path and both hashes.
3. `data/sources/abo/products.json`: the item ID gives the untouched title, brand, bullet points and measurements.
