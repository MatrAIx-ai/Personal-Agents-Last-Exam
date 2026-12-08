# ReceiptRecheck coverage

Run `node evidence/data/coverage.cjs` from the App root. The window is 2025-01-01 through 2026-12-31 inclusive in `America/Los_Angeles`. Date-only observations use the report date. Invalid dates fail the run.

Core exposes 579 purchase, claim and credit objects on 264 distinct dates across the four validated imports. Their associated 310 decision rows and 4 price observations are also counted below.

893 records on **277 distinct dates** from 2025-01-01 to 2026-12-31. 453 calendar days have no event. A decision and its later credit each count as a business record. A shared day counts once.

| Source | Date field | Records | Dates | First | Last |
| --- | --- | --- | --- | --- | --- |
| purchases | purchasedAt | 216 | 216 | 2025-01-01 | 2026-12-31 |
| claims | createdAt | 53 | 49 | 2025-01-04 | 2026-11-27 |
| decisions | at | 310 | 208 | 2025-01-01 | 2026-12-31 |
| ledger | postedAt | 310 | 204 | 2025-01-01 | 2026-12-31 |
| observations | reportedOn | 4 | 1 | 2026-11-27 | 2026-11-27 |
| captures | purchasedAt | 0 | 0 | — | — |

## Monthly coverage

| Month | Purchases | Claims | Decisions | Credits | Observations | Captures | Synthetic | Mixed | Real | Dates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 7 | 1 | 7 | 7 | 0 | 0 | 22 | 0 | 0 | 8 |
| 2025-02 | 9 | 4 | 11 | 11 | 0 | 0 | 35 | 0 | 0 | 11 |
| 2025-03 | 8 | 2 | 8 | 8 | 0 | 0 | 26 | 0 | 0 | 12 |
| 2025-04 | 10 | 1 | 15 | 15 | 0 | 0 | 41 | 0 | 0 | 12 |
| 2025-05 | 8 | 2 | 12 | 11 | 0 | 0 | 33 | 0 | 0 | 11 |
| 2025-06 | 11 | 3 | 9 | 10 | 0 | 0 | 33 | 0 | 0 | 11 |
| 2025-07 | 7 | 2 | 13 | 13 | 0 | 0 | 35 | 0 | 0 | 10 |
| 2025-08 | 10 | 2 | 22 | 22 | 0 | 0 | 56 | 0 | 0 | 12 |
| 2025-09 | 8 | 1 | 12 | 12 | 0 | 0 | 33 | 0 | 0 | 11 |
| 2025-10 | 10 | 2 | 19 | 19 | 0 | 0 | 50 | 0 | 0 | 14 |
| 2025-11 | 11 | 6 | 18 | 18 | 0 | 0 | 53 | 0 | 0 | 18 |
| 2025-12 | 10 | 3 | 15 | 13 | 0 | 0 | 41 | 0 | 0 | 10 |
| 2026-01 | 6 | 1 | 8 | 10 | 0 | 0 | 25 | 0 | 0 | 7 |
| 2026-02 | 8 | 1 | 15 | 15 | 0 | 0 | 39 | 0 | 0 | 10 |
| 2026-03 | 10 | 1 | 16 | 16 | 0 | 0 | 43 | 0 | 0 | 12 |
| 2026-04 | 7 | 3 | 11 | 11 | 0 | 0 | 32 | 0 | 0 | 10 |
| 2026-05 | 9 | 6 | 14 | 14 | 0 | 0 | 43 | 0 | 0 | 16 |
| 2026-06 | 10 | 2 | 14 | 14 | 0 | 0 | 40 | 0 | 0 | 12 |
| 2026-07 | 8 | 1 | 9 | 9 | 0 | 0 | 27 | 0 | 0 | 10 |
| 2026-08 | 11 | 3 | 11 | 11 | 0 | 0 | 36 | 0 | 0 | 16 |
| 2026-09 | 8 | 2 | 9 | 9 | 0 | 0 | 28 | 0 | 0 | 9 |
| 2026-10 | 8 | 1 | 12 | 12 | 0 | 0 | 33 | 0 | 0 | 10 |
| 2026-11 | 12 | 3 | 17 | 17 | 4 | 0 | 45 | 4 | 4 | 15 |
| 2026-12 | 10 | 0 | 13 | 13 | 0 | 0 | 36 | 0 | 0 | 10 |

## Account partitions

| Account | Purchases | Claims | Credits | Balance (cents) |
| --- | --- | --- | --- | --- |
| shopper-1 | 58 | 14 | 80 | 6865 |
| shopper-2 | 56 | 12 | 73 | 5890 |
| shopper-3 | 58 | 14 | 89 | 7110 |
| shopper-4 | 44 | 13 | 68 | 5705 |

## Exclusions

| Source | Record | Date | Reason |
| --- | --- | --- | --- |
| captures | capture-1 | 2021-09-08 | Outside the coverage window |
| captures | capture-2 | 2021-09-11 | Outside the coverage window |
| captures | capture-3 | 2021-09-12 | Outside the coverage window |
| captures | capture-4 | 2021-07-21 | Outside the coverage window |
| captures | capture-5 | 2021-07-25 | Outside the coverage window |

## Consistency checks

- Matched 4 USDA price observations to dated basket lines. 66 purchases hit a unit cap. 0 repeated baskets by exact SKU/quantity set.
- Verified line totals, discounts, omitted item totals, tax, frozen rates, case amounts, payment identities and account ownership.
- Verified 5 protected JPEGs (850013 bytes) and 50 public product photos against independent file hashes.

## SHA-256 of inputs

Text files use UTF-8 with LF line endings. Photo digests cover the exact JPEG bytes.

| File | SHA-256 |
| --- | --- |
| data/catalog.json | 49d86708da544824df0ac17f3df138a3fe326fec521986eabb51b25aec4da05b |
| data/history.json | 36e6ffb5a65d30a8f4e9d5845390fc0b07a50301fa886d6015fc1a5f6f234ca0 |
| data/captures.json | 1f75cfbdec3da9b0ebf8f729595c313b1748b3863918c418b11c065931cfd6a9 |
| evidence/data/photos.json | 7ae9a1b09f8ad5c2a89cdeef790afa39f646506a440b7f03fb66cad93c77c764 |

USDA observation subset (compact JSON, stored key order): `cc1e880350a6046b3442aea546368eadf43c66e8d7cba9ac3ddd12e5f6f4dead`.

## Daily counts

Each cell lists the calendar day and the number of included records across all sources. Omitted days have zero records.

| Month | Day × records |
| --- | --- |
| 2025-01 | 01 × 3, 03 × 3, 04 × 1, 09 × 3, 15 × 3, 17 × 1, 20 × 1, 31 × 7 |
| 2025-02 | 02 × 3, 04 × 5, 05 × 3, 06 × 2, 07 × 2, 08 × 4, 09 × 4, 10 × 4, 11 × 2, 16 × 3, 26 × 3 |
| 2025-03 | 01 × 3, 04 × 3, 10 × 3, 12 × 3, 16 × 1, 20 × 3, 21 × 1, 23 × 1, 24 × 1, 27 × 3, 28 × 1, 29 × 3 |
| 2025-04 | 01 × 5, 04 × 3, 10 × 3, 11 × 3, 12 × 5, 18 × 5, 20 × 5, 22 × 1, 23 × 1, 25 × 2, 26 × 3, 28 × 5 |
| 2025-05 | 01 × 5, 04 × 7, 05 × 1, 06 × 1, 07 × 4, 08 × 3, 22 × 3, 26 × 3, 29 × 1, 30 × 4, 31 × 1 |
| 2025-06 | 01 × 2, 02 × 6, 04 × 4, 05 × 5, 09 × 1, 10 × 3, 12 × 3, 16 × 1, 25 × 3, 29 × 1, 30 × 4 |
| 2025-07 | 01 × 3, 05 × 6, 06 × 1, 07 × 1, 09 × 3, 18 × 5, 24 × 6, 25 × 1, 26 × 4, 31 × 5 |
| 2025-08 | 06 × 5, 08 × 7, 14 × 3, 17 × 8, 18 × 2, 19 × 7, 20 × 1, 21 × 3, 22 × 7, 23 × 5, 25 × 5, 30 × 3 |
| 2025-09 | 02 × 3, 03 × 5, 06 × 3, 07 × 1, 08 × 1, 09 × 1, 14 × 5, 22 × 3, 24 × 5, 25 × 3, 29 × 3 |
| 2025-10 | 07 × 5, 10 × 3, 11 × 1, 12 × 1, 14 × 2, 15 × 5, 19 × 3, 20 × 3, 21 × 1, 22 × 1, 24 × 6, 26 × 7, 28 × 7, 29 × 5 |
| 2025-11 | 02 × 5, 06 × 3, 08 × 3, 09 × 1, 10 × 2, 12 × 6, 13 × 2, 14 × 2, 15 × 1, 17 × 1, 19 × 5, 20 × 3, 24 × 1, 25 × 6, 26 × 1, 27 × 2, 28 × 4, 30 × 5 |
| 2025-12 | 02 × 6, 06 × 1, 12 × 3, 17 × 1, 18 × 7, 23 × 3, 24 × 3, 29 × 5, 30 × 4, 31 × 8 |
| 2026-01 | 01 × 6, 02 × 4, 11 × 1, 12 × 5, 13 × 1, 20 × 3, 25 × 5 |
| 2026-02 | 03 × 5, 04 × 5, 10 × 5, 12 × 5, 13 × 2, 14 × 1, 16 × 3, 17 × 9, 22 × 1, 27 × 3 |
| 2026-03 | 01 × 1, 05 × 5, 06 × 3, 09 × 5, 13 × 5, 15 × 6, 16 × 1, 17 × 1, 19 × 3, 23 × 5, 24 × 5, 27 × 3 |
| 2026-04 | 01 × 2, 02 × 3, 03 × 1, 04 × 2, 07 × 5, 09 × 3, 10 × 3, 12 × 5, 13 × 3, 23 × 5 |
| 2026-05 | 05 × 5, 06 × 3, 07 × 3, 10 × 3, 14 × 3, 17 × 3, 18 × 1, 20 × 3, 21 × 5, 22 × 1, 23 × 1, 24 × 5, 25 × 2, 26 × 3, 27 × 1, 28 × 1 |
| 2026-06 | 03 × 3, 06 × 3, 12 × 5, 13 × 5, 15 × 5, 19 × 3, 22 × 5, 23 × 3, 24 × 4, 25 × 1, 26 × 2, 27 × 1 |
| 2026-07 | 01 × 1, 08 × 1, 09 × 1, 10 × 2, 12 × 3, 16 × 3, 20 × 5, 21 × 3, 24 × 5, 25 × 3 |
| 2026-08 | 02 × 5, 03 × 1, 05 × 1, 07 × 3, 09 × 1, 10 × 1, 12 × 1, 13 × 1, 14 × 3, 16 × 3, 18 × 5, 19 × 2, 20 × 1, 21 × 1, 22 × 3, 23 × 4 |
| 2026-09 | 03 × 1, 05 × 3, 09 × 3, 13 × 3, 19 × 1, 20 × 8, 21 × 1, 27 × 7, 28 × 1 |
| 2026-10 | 02 × 5, 05 × 5, 10 × 3, 11 × 1, 12 × 1, 13 × 6, 16 × 1, 18 × 5, 30 × 3, 31 × 3 |
| 2026-11 | 05 × 5, 07 × 1, 08 × 3, 15 × 5, 16 × 3, 17 × 1, 21 × 5, 23 × 3, 24 × 1, 25 × 8, 26 × 1, 27 × 7, 28 × 1, 29 × 6, 30 × 3 |
| 2026-12 | 02 × 5, 05 × 3, 06 × 3, 10 × 5, 21 × 5, 22 × 1, 23 × 7, 24 × 1, 30 × 3, 31 × 3 |
