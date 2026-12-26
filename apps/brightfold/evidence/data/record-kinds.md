# Record kinds: BrightFold, mirroring Rinse

Collected: 2026-11-30, 2026-12-09 (the archived pages are dated December 2024 to November 2026; see `data/public-sources.json`). Seed: `data/evaluation.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles (`real-data.json` → `timezone`). Seed clock: 2026-12-31T22:00:00-08:00.

Collection dates here are UTC, as recorded. The collection run of 2026-12-09 (03:15 to 07:50 UTC; `contribution/dataset.json` gives its end) fell on the evening of 2026-12-08 in the counting zone, which is the date the check prints for the source.

Written by `node data/labels.cjs` from the seed, `data/catalog.cjs` and the collection statistics in `real-data.json`; the check's report is [real-data-report.md](real-data-report.md) ([HTML](real-data-report.html)).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| services | yes | no | `rinse-sf-public-prices` (Rinse San Francisco pages) | 63 | 2 | 2 / 0 / 0 / 0 | none synthetic; names, turnaround (3–4 days), rush, detergents (Scented, Hypoallergenic) and headings as published; the description is BrightFold's wording |
| items | yes | no | `rinse-sf-public-prices` (Rinse San Francisco pages) | 269 | 25 | 25 / 0 / 0 / 0 | none synthetic; each item under its published name and heading |
| service_areas | yes | no | `rinse-sf-public-prices` (Rinse San Francisco pages) | 1,320 | 66 | 66 / 0 / 0 / 0 |  |
| pricebooks | yes | yes | `rinse-sf-public-prices` (Rinse San Francisco pages) | 63 | 8 | 0 / 8 / 0 / 0 | none synthetic; mixed: the Priority Window fee has no published amount, and the fees no San Francisco page published before 2026-04-01 carry back their first real value |
| slots | yes | yes | `rinse-sf-public-prices` (Rinse San Francisco pages) | 6 | 390 | 0 / 0 / 0 / 390 | dated windows of Rinse's published schedule (the standard 8–10 PM window and 1-hour Priority Windows); the dates, capacity and closures are generated because Rinse shows them only inside an account |
| accounts | no | no | `brightfold-synthetic` |  | 1 | 0 / 0 / 0 / 1 | the customer's own profile, saved detergent preference and website sign-in (an example.com email, a reserved 555-01xx phone and a salted hash of the demo password); Rinse shows a profile only inside the account |
| addresses | no | no | `brightfold-synthetic` |  | 2 | 0 / 0 / 0 / 2 | the customer's own saved addresses: invented street names in real cities and ZIP codes of the service area |
| quotes | no | no | `brightfold-synthetic` |  | 156 | 0 / 0 / 0 / 156 | the customer's own quotes; no public source holds them |
| orders | no | no | `brightfold-synthetic` |  | 122 | 0 / 0 / 0 / 122 | the customer's own orders and their timelines; no public source holds them |
| notices | no | no | `brightfold-synthetic` |  | 730 | 0 / 0 / 0 / 730 | the customer's own in-App notices, one per timeline entry |
| invoices | no | no | `brightfold-synthetic` |  | 121 | 0 / 0 / 0 / 121 | the customer's own simulated invoices and $0.00 cancellation records |

Public kinds are labelled from the provenance each record carries: a price book is `mixed` because at least its Priority Window fee is BrightFold's own amount, and every `real` or `mixed` label names the observation it was read from, its collection time and the SHA-256 of the page as fetched (`labels.json`). The public share by kind and month, and the price points inside each price book (193 of 213 real), are in [../coverage.md](../coverage.md#real-and-synthetic-records-by-kind).

**Read the Full bag before 2026-04-01 with its condition.** In `pb-2024-12-05`, `pb-2024-12-08`, `pb-2025-01-08`, `pb-2025-10-15`, `pb-2025-12-27`, `pb-2026-01-29` the Full bag is real as the Rinse Repeat plan rate, because Rinse priced pay-as-you-go Wash & Fold per pound then. Each of those price books carries the condition in `provenance.conditions`, and its label repeats it.

## Local collection, per record kind

The raw pages stay on the author's machine as excerpts of the passages used, with the SHA-256 of the full page and its archive URL in `data/public-sources.json`. `node data/collect.cjs --raw <dir> --parsed` writes the records as read; `collect_stats.py` counts them:

- **pricebooks**: 63 records from 63 raw files (915,832 bytes), collected 2026-11-30, 2026-12-09; by month of the record's own date: 2024-12 3, 2025-01 3, 2025-02 1, 2025-03 2, 2025-04 6, 2025-05 5, 2025-06 2, 2025-07 5, 2025-08 1, 2025-10 1, 2025-11 3, 2025-12 2, 2026-01 2, 2026-02 5, 2026-03 1, 2026-04 4, 2026-05 3, 2026-06 1, 2026-08 1, 2026-09 5, 2026-10 2, 2026-11 4, 2026-12 1. Raw file list SHA-256 `9c56596bd34c649d4b9554eff4e784bd61cb1d2624074fcb162d6f7da3a18120`.
- **services**: 63 records from 63 raw files (209,310 bytes), collected 2026-11-30, 2026-12-09; by month of the record's own date: 2024-12 3, 2025-01 3, 2025-02 1, 2025-03 2, 2025-04 6, 2025-05 5, 2025-06 2, 2025-07 5, 2025-08 1, 2025-10 1, 2025-11 3, 2025-12 2, 2026-01 2, 2026-02 5, 2026-03 1, 2026-04 3, 2026-05 3, 2026-06 2, 2026-08 2, 2026-09 4, 2026-10 2, 2026-11 4, 2026-12 1. Raw file list SHA-256 `82faeabf035d9d839100e53df678998b33a1f106791f12a3d517369d9759d1e0`.
- **service_areas**: 1,320 records from 20 raw files (32,486 bytes), collected 2026-12-09; by month of the record's own date: 2024-12 66, 2025-01 66, 2025-03 66, 2025-04 66, 2025-05 132, 2025-07 132, 2025-11 66, 2025-12 66, 2026-01 66, 2026-02 66, 2026-04 132, 2026-05 66, 2026-06 66, 2026-08 66, 2026-09 66, 2026-10 66, 2026-11 66. Raw file list SHA-256 `58b13fb4f1b2551f1eebc2b90d09a79b7dc110ffabc443344d9d36e888e7f223`.
- **items**: 269 records from 14 raw files (806,276 bytes), collected 2026-11-30, 2026-12-09; by month of the record's own date: 2024-12 21, 2025-01 21, 2025-03 21, 2025-04 21, 2025-05 42, 2025-07 42, 2025-11 21, 2025-12 21, 2026-01 22, 2026-02 22, 2026-11 15. Raw file list SHA-256 `8ec88459803f758547bd7f6c3c69b2ddc3f03e0c984c5568a022782e59021014`.
- **slots**: 6 records from 6 raw files (151,247 bytes), collected 2026-11-30, 2026-12-09; by month of the record's own date: 2026-10 2, 2026-11 4. Raw file list SHA-256 `1f1011e7622d13d4a7335b0c864c39926cb892986999924f8c4a94dcd56e1226`.

## How the seed was chosen from the local collection

Every distinct record the collection supports. Services: BrightFold's two (Wash & Fold, Dry Cleaning), with the turnaround, rush, detergent and bag terms of the page records. Items: the two Wash & Fold bags and every item of the Dry Cleaning price list (23 records: the 22 items of the latest list with headings, city-20260206, under its 5 headings, and the 2025 item Sheets/Blanket that list split in January 2026). Service areas: all 66 cities of the latest market-page capture (2026-11-09), the same cities in each of its 20 captures. Price books: one version per distinct published price list; a version starts at the first price record that shows a changed value, an item that first appears or an item the list drops, so the price records reduce to 8 versions. Windows: none come from the collection, which holds only Rinse's published schedule (the standard 8–10 PM window and 1-hour Priority Windows). The account's records are generated (data/generate.cjs).

## The product's own count for the same query

- **items**: 24 on the product: "Dry Cleaning price list on the San Francisco market page (latest list with headings, Internet Archive capture city-20260206; the same 22 items priced by the pricing endpoint on 2026-12-09) and the two Wash & Fold bags (R01)", 2026-02-06. The seed has 25 (the same 24, plus Sheets/Blanket, the 2025 item; the price book in effect offers exactly the 24).
- **service_areas**: 66 on the product: "Cities we serve in the San Francisco Bay Area (market page, Internet Archive capture city-20261109)", 2026-11-09. The seed has 66.

## Public facts, private data and the leak scan

Since #633, published business facts stay as published: Rinse's name, its product and item names (Wash & Fold, Dry Cleaning, the price list with its headings, the Rinse Repeat plan) and the pages records are read from appear in the public records and are declared in `public_fields`. BrightFold is the App's own name. The customer, their addresses, sign-in and every message are invented (an example.com email and a reserved 555-01xx phone). `collect_stats.py` searched the seed for 0 non-public values (none declared: the parsed records hold only published facts) on 2026-12-21: 0 found. The check runs its own scan over every string in the seed except the declared public facts.

## Advisory notes and exceptions

- **Windows are a public kind left synthetic.** Rinse publishes its schedule (the standard 8–10 PM window seven nights a week, and 1-hour Priority Windows including 7–8 PM) but shows dated windows and their availability only inside an account. BrightFold's windows follow that schedule; the dated windows, their capacity and closures are generated ([../../data/README.md](../../data/README.md#windows)). The check therefore flags every month of `slots` below the 80% default; that is the recorded reason, not a gap in the collection. A signed-in capture of Rinse's scheduler would be the source for daily availability; none is held (review item 7).
- **The report's headline share counts the windows.** Among the kinds built from the collection (services, items, service areas, price books) every record is `real` or `mixed`; the 390 synthetic windows are what bring the headline down. Before the collection month (2026-12) they are 312 of the 320 dated public records.
- **Price books are all `mixed`.** Rinse names no amount for the Priority Window fee, and no San Francisco page published the pickup & delivery and service fees before 2026-04-01; the share check counts `mixed` with `real`.
- **The seed holds about 1 in 20 of the city rows and 1 in 11 of the item rows read.** The 20 market-page captures list the same 66 cities and the price lists repeat the same items, so the seed's distributions match the collection's (the check prints both).
- **The fixtures.** `fixtures/minimal.json`, `delay.json`, `boundary.json` and `new-customer.json` are smoke fixtures for focused tests, loaded through Infra with their own bindings; they carry the same services, items, the same 66 cities and the real price book in effect in November 2026 (`pb-2026-05-05`) and reuse the evaluation seed's record IDs, so they are not listed as separate seeds here. The default seed, which the Web Host, the walkthrough and the layout pairs open, is `data/evaluation.json`.
- The full-window coverage and loading evidence is separate: [../coverage.md](../coverage.md).
