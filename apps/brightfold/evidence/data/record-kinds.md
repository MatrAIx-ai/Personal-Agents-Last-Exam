# Record kinds: BrightFold, mirroring Rinse

Collected: 2026-11-30, 2026-12-09 (the archived pages are dated December 2024 to November 2026; see `data/public-sources.json`). Seed: `data/evaluation.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles (`real-data.json` → `timezone`). Seed clock: 2026-12-31T22:00:00-08:00.

Collection dates here are UTC, as recorded. The collection run of 2026-12-09 (03:15 to 07:50 UTC; `contribution/dataset.json` gives its end) fell on the evening of 2026-12-08 in the counting zone, which is the date the check prints for the source.

Written by `node data/labels.cjs` from the seed, `data/catalog.cjs` and the collection statistics in `real-data.json`; the check's report is [real-data-report.md](real-data-report.md) ([HTML](real-data-report.html)).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| services | yes | no | `rinse-sf-public-prices` (Rinse San Francisco pages) | 62 | 2 | 1 / 1 / 0 / 0 | none synthetic; Wash & Fold is mixed: the detergent names are the approved proposal's |
| service_areas | yes | no | `rinse-sf-public-prices` (Rinse San Francisco pages) | 1,320 | 66 | 66 / 0 / 0 / 0 |  |
| pricebooks | yes | yes | `rinse-sf-public-prices` (Rinse San Francisco pages) | 63 | 5 | 0 / 5 / 0 / 0 | none synthetic; mixed: fees no San Francisco page published before 2026-04-01 carry back their first real value, and the late cancellation fee is BrightFold's own rule |
| slots | yes | yes | `rinse-sf-public-prices` (Rinse San Francisco pages) | 5 | 334 | 0 / 0 / 0 / 334 | the window schedule is BrightFold's own: 6–8 PM from the approved proposal, 8–10 PM at Rinse's published hours; dated windows, capacity and closures generated (Rinse shows them only inside an account) |
| accounts | no | no | `brightfold-synthetic` |  | 1 | 0 / 0 / 0 / 1 | the customer's own profile and saved detergent preference; Rinse shows it only inside the account |
| addresses | no | no | `brightfold-synthetic` |  | 2 | 0 / 0 / 0 / 2 | the customer's own saved addresses: invented street names in real cities and ZIP codes of the service area |
| quotes | no | no | `brightfold-synthetic` |  | 164 | 0 / 0 / 0 / 164 | the customer's own quotes; no public source holds them |
| orders | no | no | `brightfold-synthetic` |  | 120 | 0 / 0 / 0 / 120 | the customer's own orders and their timelines; no public source holds them |
| notices | no | no | `brightfold-synthetic` |  | 705 | 0 / 0 / 0 / 705 | the customer's own in-App notices, one per timeline entry |
| invoices | no | no | `brightfold-synthetic` |  | 119 | 0 / 0 / 0 / 119 | the customer's own simulated invoices and fee records |

Public kinds are labelled from the provenance each record carries: a price book is `mixed` because at least its late cancellation fee is BrightFold's own, and every `real` or `mixed` label names the observation it was read from, its collection time and the SHA-256 of the page as fetched (`labels.json`). The public share by kind and month, and the price points inside each price book (51 of 62 real), are in [../coverage.md](../coverage.md#real-and-synthetic-records-by-kind).

**Read the Full bag before 2026-04-01 with its condition.** In `pb-2024-12-05`, `pb-2025-01-08`, `pb-2025-12-27` the Full bag is real as the Rinse Repeat plan rate, because Rinse priced pay-as-you-go Wash & Fold per pound then. Each of those price books carries the condition in `provenance.conditions`, and its label repeats it.

## Local collection, per record kind

The raw pages stay on the author's machine as excerpts of the passages used, with the SHA-256 of the full page and its archive URL in `data/public-sources.json`. `node data/collect.cjs --raw <dir> --parsed` writes the records as read; `collect_stats.py` counts them:

- **pricebooks**: 63 records from 63 raw files (910,380 bytes), collected 2026-11-30, 2026-12-09; by month of the record's own date: 2024-12 3, 2025-01 3, 2025-02 1, 2025-03 2, 2025-04 6, 2025-05 5, 2025-06 2, 2025-07 5, 2025-08 1, 2025-10 1, 2025-11 3, 2025-12 2, 2026-01 2, 2026-02 5, 2026-03 1, 2026-04 4, 2026-05 3, 2026-06 1, 2026-08 1, 2026-09 5, 2026-10 2, 2026-11 4, 2026-12 1. Raw file list SHA-256 `8b1fa42ba44296f3368d86770a996369f61bec1fe6a8940ff41f3c8fe81a4183`.
- **services**: 62 records from 62 raw files (37,965 bytes), collected 2026-12-09; by month of the record's own date: 2024-12 3, 2025-01 3, 2025-02 1, 2025-03 2, 2025-04 6, 2025-05 5, 2025-06 2, 2025-07 5, 2025-08 1, 2025-10 1, 2025-11 3, 2025-12 2, 2026-01 2, 2026-02 5, 2026-03 1, 2026-04 3, 2026-05 3, 2026-06 2, 2026-08 2, 2026-09 4, 2026-10 2, 2026-11 3, 2026-12 1. Raw file list SHA-256 `8dc0b66b9cfa299ce558081b7db1e318a0eec49437378692321b422471169a15`.
- **service_areas**: 1,320 records from 20 raw files (27,034 bytes), collected 2026-12-09; by month of the record's own date: 2024-12 66, 2025-01 66, 2025-03 66, 2025-04 66, 2025-05 132, 2025-07 132, 2025-11 66, 2025-12 66, 2026-01 66, 2026-02 66, 2026-04 132, 2026-05 66, 2026-06 66, 2026-08 66, 2026-09 66, 2026-10 66, 2026-11 66. Raw file list SHA-256 `cbbb33714d8cdabb57ef913cb7202ac1106cca0486b3f6ffc2e9c2039d0fc112`.
- **slots**: 5 records from 5 raw files (2,719 bytes), collected 2026-12-09; by month of the record's own date: 2026-10 2, 2026-11 3. Raw file list SHA-256 `b8dd2b32be8218cd1f0475f7703f09674889ee2af5a64bcb10b452e36199f373`.

## How the seed was chosen from the local collection

Every distinct record the collection supports. Services: BrightFold's two, built on the turnaround, rush and bag-size terms of the page records (the approved catalogue keeps six of Rinse's garment categories). Service areas: all 66 cities of the latest market-page capture (2026-11-09), the same cities in each of its 20 captures. Price books: one version per distinct published price list; a version starts at the first price record that shows a changed value, so the price records reduce to 5 versions. Windows: none come from the collection, which holds only Rinse's published hours. The account's records are generated (data/generate.cjs).

## The product's own count for the same query

66 cities: "Cities we serve in the San Francisco Bay Area (market page, Internet Archive capture city-20261109)", 2026-11-09. The seed has 66.

## Anonymisation and the leak scan

The only business in the public records is the product itself; the seed names BrightFold, never Rinse, and holds no link, phone number or e-mail address. The customer, their addresses and every message are invented. `collect_stats.py` searched the seed for 76 real values (archive_url, publisher, url of every record read) on 2026-12-12: 0 found. The check runs its own scan over every string in the seed.

## Advisory notes and exceptions

- **Windows are a public kind left synthetic.** Rinse publishes its pickup and delivery hours (8–10 PM, seven days a week) but shows dated windows and their availability only inside an account. BrightFold keeps the approved proposal's second, 6–8 PM window, because its W3 and W4 examples rebook a closed 18:00 return to the 20:00 window of the same evening ([../../data/README.md](../../data/README.md#windows)). The check therefore flags every month of `slots` below the 80% default; that is the recorded reason, not a gap in the collection.
- **The report's headline share counts the windows.** Among the three kinds built from the collection (services, service areas, price books) every record is `real` or `mixed`; the 334 synthetic windows are what bring the headline down. Before the collection month (2026-12) they are 291 of the 296 dated public records.
- **Price books are all `mixed`.** No San Francisco page published the pickup & delivery and service fees before 2026-04-01, and Rinse has no late cancellation fee; the share check counts `mixed` with `real`.
- **The seed holds 1 in 20 of the city rows read.** The 20 market-page captures list the same 66 cities, so the seed's distribution matches the collection's (the check prints both).
- **The fixtures.** `fixtures/minimal.json`, `delay.json` and `boundary.json`, which the walkthrough and the layout pairs load, carry the same services, the same 66 cities and the real price book in effect in November 2026 (`pb-2026-05-05`). They reuse the evaluation seed's record IDs, so they are not listed as separate seeds here.
- The full-window coverage and loading evidence is separate: [../coverage.md](../coverage.md).
