# Record kinds: Mendwell Pharmacy, mirroring CVS Pharmacy

Collected: 2026-12-08 (three store pages saved by hand), 2026-12-24 (380 archived store pages, the price data and the fee), 2026-12-01 and 2026-12-09 (the medicines' labels). The photographs, files of the pages and not records, were downloaded on 2026-12-24 and 2026-12-25 (UTC), which is 2026-12-24 in New York, the zone of the report's dates. Seeds: `fixtures/minimal.json` (the task fixture, clock 2026-11-18T12:00:00-05:00) and `dataset/full.json` (the delivery dataset at the end of its window; a Task loads a selection of it, clock 2027-01-01T00:00:00-05:00). Window: 2025-01-01 to 2026-12-31. Counting time zone: America/New_York.

This page, `real-data.json`, `labels.json` and the three files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds, `dataset/store-pages.json`, `dataset/cash-prices.json` and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The whole window, how the stores were collected and chosen, and the rules of reading are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- |
| store | yes | yes | `store-page-st-1` to `store-page-st-3`, `store-pages-archive` | 115 | 40 and 40 | 0 / 80 / 0 / 0 |  |
| store_hours | yes | yes | `store-page-st-1` to `store-page-st-3`, `store-pages-archive` | 382 | 960 by month | 180 / 0 / 774 / 6 | 6: a page of the month shows other hours |
| store_services | yes | yes | `store-page-st-1` to `store-page-st-3`, `store-pages-archive` | 382 | 960 by month | 139 / 0 / 774 / 47 | 47: a page of the month shows another list |
| medicine | yes | no | the twelve `label-d-...` | 39 | 12 and 12 | 0 / 24 / 0 / 0 |  |
| label_facts | yes | no | the twelve `label-d-...` and 27 `label-archive-d-...` | 314 | 288 by month | 280 / 0 / 0 / 8 | 8: a label version in force states a fact differently |
| cash_price | yes | yes | `nadac-2026`, `ny-dispensing-fee` | 378 | 24 and 24 | 0 / 48 / 0 / 0 |  |
| prescription | no | no |  |  | 25 and 38 | 0 / 0 / 0 / 63 | A person's prescriptions are private health records. |
| fill | no | no |  |  | 155 and 160 | 0 / 0 / 0 / 315 | A person's fills are private. The App writes them while the history and the dataset are replayed. |
| pharmacist_note | no | no |  |  | 8 and 19 | 0 / 0 / 0 / 27 | A pharmacist's note about a fill is private. |
| refusal | no | no |  |  | 5 and 8 | 0 / 0 / 0 / 13 | What happened to a person at the counter is private. |
| claim | no | no |  |  | 175 and 183 | 0 / 0 / 0 / 358 | A person's insurance claims are private. The App writes them from the invented plans' rules. |
| plan_request | no | no |  |  | 17 and 17 | 0 / 0 / 0 / 34 | A request to a person's drug plan and its answer are private. |
| renewal | no | no |  |  | 2 and 9 | 0 / 0 / 0 / 11 | A renewal request goes between a person, the pharmacy and the prescriber. |
| authorization | no | no |  |  | 2 and 13 | 0 / 0 / 0 / 15 | A person's prepayments are private. |
| charge | no | no |  |  | 129 and 142 | 0 / 0 / 0 / 271 | A person's payments are private. |
| grant | no | no |  |  | 6 and 10 | 0 / 0 / 0 / 16 | Who may act for whom in the household is private. |
| notice | no | no |  |  | 409 and 497 | 0 / 0 / 0 / 906 | Notices about a person's fills and prescriptions are private. The App writes their text. |
| approval | no | no |  |  | 0 and 0 | 0 / 0 / 0 / 0 | A person's own confirmations. A seed carries none. |
| person | no | no |  |  | 4 and 4 | 0 / 0 / 0 / 8 | The people of the household are invented. |
| prescriber | no | no |  |  | 3 and 3 | 0 / 0 / 0 / 6 | The prescribers are invented: a real name would tie a real person to an invented prescription. |
| plan | no | no |  |  | 2 and 2 | 0 / 0 / 0 / 4 | The two drug plans are invented. What a plan pays for reaches a person only with their own claims, and the pharmacy's public pages publish no plan terms. |
| payment_card | no | no |  |  | 4 and 4 | 0 / 0 / 0 / 8 | A person's payment cards are private. The last four digits are invented. |

Two numbers stand for the fixture and the dataset. Both hold the same 40 stores, twelve medicines and 24 cash prices, so the check counts each of these twice. The stores and the prices are marked time-sensitive; the labels are reference data.

## What a label says

- `store`: `mixed`. The store number, the address and the phone number are as the store's pages print them (`stores` in `dataset/store-pages.json`); the name is the street, because the site names a store by it. The pharmacy hours with the lunch closure and the in-store services are those of the store's newest page. The ID is the App's own, and the stock is invented, because no page publishes it. For `st-38` the newest page falls in a week with a holiday, so the day it changes comes from the next newest page (`note`).
- `store_hours` and `store_services`: a store's week and its services list in a month. `real` when a page of that month shows them; `filled` when no page of the month exists: `rule` says `between` when the pages before and after both show them (`based_on` and `next_page` name them), and `assumed` when the value comes from a page of another date; `synthetic` when a page of the month shows something else, with what it shows as the reason. The App keeps one week and one list per store, those of the newest page. A service listed twice on a page counts once.
- `medicine`: `mixed`. Name, strength, form and the two facts are the cited label's, the facts in this package's own words (`rewritten`). The ID and the two quantities are the App's own. The link to the label is a public fact (`public_fields`).
- `label_facts`: the two facts in a month. `real` when every label version in force in the month states them, with the version in force on the 15th as the source; `synthetic` when one states a fact differently: `d-sertraline-50` in 2025-01 to 2025-08.
- `cash_price`: `mixed`. The unit price and the fee are published, the sum is calculated here (`ndc`, `nadac_per_unit`, `units`). It is an estimate and not a store's price; the store pages publish none. The "NY Prescription Drug Price List" that the locator's footer links opens the State Education Department's list of 150 drugs (`ny-price-list`), whose price column is an empty field for each pharmacy to fill in, so it gives no price. Five of the twelve medicines are on it in the same strength and quantity (albuterol inhaler 8.5 g; levothyroxine 50 mcg, 30; metformin 500 mg, 60; sertraline 50 mg, 30; warfarin 5 mg, 30).

A filled value is not real. `page`, `based_on` and `next_page` are the names of pages in `dataset/store-pages.json`, which gives each one's address, capture time and hash.

## By month, and how it relates to `dataset/COVERAGE.md`

The file `seeds/by-month.json` holds 960 `store_hours`, 960 `store_services` and 288 `label_facts`, dated the 15th of each month. `dataset/COVERAGE.md` counts the same months by the same rule in its real share: "observed" is `real` here, "by continuity" is `filled` with `between`, "assumed" is `filled` with `assumed`, "differs" is `synthetic`. The coverage report counts continuity as real and gives it as a figure of its own; this report does not count it as real. `evidence/tools/real-data.cjs` judges every month again from the pages and stops if one number of one month differs.

| Kind | Over the 24 months |
| --- | --- |
| `store_hours` | 180 real, 385 filled between two pages, 389 filled as an assumption, 6 synthetic of 960 |
| `store_services` | 139 real, 213 filled between two pages, 561 filled as an assumption, 47 synthetic of 960 |
| `label_facts` | 280 real, 8 synthetic of 288 |

| Month | Hours: real | between | assumed | synthetic | Services: real | between | assumed | synthetic | Label facts: real | synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 5 | 0 | 35 | 0 | 0 | 0 | 35 | 5 | 11 | 1 |
| 2025-02 | 14 | 4 | 20 | 2 | 0 | 0 | 24 | 16 | 11 | 1 |
| 2025-03 | 2 | 16 | 22 | 0 | 0 | 0 | 38 | 2 | 11 | 1 |
| 2025-04 | 6 | 15 | 17 | 2 | 0 | 0 | 32 | 8 | 11 | 1 |
| 2025-05 | 2 | 20 | 18 | 0 | 0 | 0 | 38 | 2 | 11 | 1 |
| 2025-06 | 2 | 22 | 16 | 0 | 1 | 0 | 38 | 1 | 11 | 1 |
| 2025-07 | 8 | 20 | 12 | 0 | 7 | 1 | 31 | 1 | 11 | 1 |
| 2025-08 | 9 | 23 | 7 | 1 | 9 | 7 | 23 | 1 | 11 | 1 |
| 2025-09 | 8 | 25 | 7 | 0 | 8 | 12 | 20 | 0 | 12 | 0 |
| 2025-10 | 5 | 29 | 6 | 0 | 4 | 17 | 18 | 1 | 12 | 0 |
| 2025-11 | 24 | 12 | 3 | 1 | 24 | 6 | 9 | 1 | 12 | 0 |
| 2025-12 | 11 | 26 | 3 | 0 | 6 | 25 | 4 | 5 | 12 | 0 |
| 2026-01 | 5 | 32 | 3 | 0 | 5 | 26 | 9 | 0 | 12 | 0 |
| 2026-02 | 7 | 31 | 2 | 0 | 6 | 26 | 7 | 1 | 12 | 0 |
| 2026-03 | 1 | 36 | 3 | 0 | 1 | 30 | 9 | 0 | 12 | 0 |
| 2026-04 | 17 | 21 | 2 | 0 | 14 | 18 | 5 | 3 | 12 | 0 |
| 2026-05 | 14 | 21 | 5 | 0 | 14 | 16 | 10 | 0 | 12 | 0 |
| 2026-06 | 14 | 14 | 12 | 0 | 14 | 11 | 15 | 0 | 12 | 0 |
| 2026-07 | 15 | 7 | 18 | 0 | 15 | 7 | 18 | 0 | 12 | 0 |
| 2026-08 | 8 | 2 | 30 | 0 | 8 | 2 | 30 | 0 | 12 | 0 |
| 2026-09 | 0 | 3 | 37 | 0 | 0 | 3 | 37 | 0 | 12 | 0 |
| 2026-10 | 0 | 3 | 37 | 0 | 0 | 3 | 37 | 0 | 12 | 0 |
| 2026-11 | 0 | 3 | 37 | 0 | 0 | 3 | 37 | 0 | 12 | 0 |
| 2026-12 | 3 | 0 | 37 | 0 | 3 | 0 | 37 | 0 | 12 | 0 |

## Local collection

| Record kind | Records | By source | By month | Raw files | Size in bytes | SHA-256 of the sorted raw file list |
| --- | --- | --- | --- | --- | --- | --- |
| store | 115 | store-pages-archive 112, store-page-st-1 1, store-page-st-3 1, store-page-st-2 1 | 2026-12 115 | 115 | 547,104,974 | `287dad7574fcaec292905e726b573730fdba24ca889b2a72f37cee467a48918b` |
| store_hours | 382 | store-pages-archive 379, store-page-st-3 1, store-page-st-1 1, store-page-st-2 1 | 2025-01 6, 2025-02 37, 2025-03 2, 2025-04 13, 2025-05 5, 2025-06 3, 2025-07 14, 2025-08 18, 2025-09 18, 2025-10 16, 2025-11 60, 2025-12 20, 2026-01 12, 2026-02 9, 2026-03 5, 2026-04 36, 2026-05 38, 2026-06 27, 2026-07 22, 2026-08 16, 2026-09 2, 2026-12 3 | 382 | 1,669,565,017 | `63eac9598b49ab26ea8678e1a1cb7cfb55c8203476b5f407e5d582485ffc1d59` |
| store_services | 382 | store-pages-archive 379, store-page-st-3 1, store-page-st-1 1, store-page-st-2 1 | 2025-01 6, 2025-02 37, 2025-03 2, 2025-04 13, 2025-05 5, 2025-06 3, 2025-07 14, 2025-08 18, 2025-09 18, 2025-10 16, 2025-11 60, 2025-12 20, 2026-01 12, 2026-02 9, 2026-03 5, 2026-04 36, 2026-05 38, 2026-06 27, 2026-07 22, 2026-08 16, 2026-09 2, 2026-12 3 | 382 | 1,669,565,017 | `63eac9598b49ab26ea8678e1a1cb7cfb55c8203476b5f407e5d582485ffc1d59` |
| medicine | 39 | 39 label versions | 2026-12 39 | 39 | 26,698,099 | `df3bc212f36671054d899a7810e61d89b34fd4de8dd0e5a133583dcc8534ba98` |
| label_facts | 314 | 39 label versions | 2025-01 13, 2025-02 12, 2025-03 15, 2025-04 12, 2025-05 13, 2025-06 13, 2025-07 12, 2025-08 14, 2025-09 12, 2025-10 12, 2025-11 15, 2025-12 13, 2026-01 12, 2026-02 14, 2026-03 12, 2026-04 13, 2026-05 12, 2026-06 13, 2026-07 14, 2026-08 14, 2026-09 14, 2026-10 14, 2026-11 13, 2026-12 13 | 39 | 26,698,099 | `df3bc212f36671054d899a7810e61d89b34fd4de8dd0e5a133583dcc8534ba98` |
| cash_price | 378 | nadac-2026 377, ny-dispensing-fee 1 | 2026-12 378 | 2 | 888,552 | `606a5a5e6abb98f6c40d1dbdf461768d049def76fc6256921ca3252b528f508b` |

What counts as one record:

- `store`: one record per store with a page, from its newest page.
- `store_hours`: one record per page: the pharmacy hours of its seven days.
- `store_services`: one record per page: its services list.
- `medicine`: one record per label version read: the product's name, strength and form in it (the oldest sertraline version prints the name without its salt).
- `label_facts`: one record per label version and month of the window in which it was in force, by the dates of DailyMed's version history.
- `cash_price`: one record per product code of the twelve medicines in the week's price data, and the fee.

The month of a store page is that of the first day it shows. A kind without a date of its own is counted in the month it was read. The archive cut 101 of the pages; the hours and the services stand before the cut on every one.

No field of a collected record is private: a store's number, address and phone number are published business facts, a label's and a price's source holds no person. So `public_fields` names what is published, `identifying_fields` is empty for all 22 kinds, and the scan has no value to search for.

How the seeds' records were chosen: Stores: a store qualifies when its newest page shows a day of 2026. (1) `st-1`, `st-2` and `st-3` stay, because the household's history is in them. (2) The others are ranked by the number of months with a page, most first, ties by the SHA-256 of the store's number. (3) For each service, rarest first, stores are taken in that order until five of the chosen stores offer it or no store is left that does: 14 stores, for MinuteClinic®, Drug disposal, Pharmacy drive thru, Vaccination Room, Rx in-store pickup, Pharmacy Care Room; the lines on 24-hour opening were not counted as services in this step. (4) Rank fills the rest: 23 stores. The stores have a page in 8 months (1), 7 months (3), 6 months (3), 5 months (19), 4 months (9), 2 months (3), 1 month (2) and 25 different weeks of hours. Medicines: all twelve of the App, whose labels were read in every version in force in the window. Prices: both quantities the App sells of each medicine. Months: the 15th of each month of the window.

The product's own count: the store locator near 10036, which prints "Showing 5 results near 10036", offers the next five and gives no total (`evidence/public-pages/store-locator-desktop-1280.png`, taken on 2026-12-04). The App has 40 stores, shows five at first and gives the total.

## Advisory notes

- `store`, count: the check counts 80, the 40 stores once in each of the two seeds. The 5 beside it are the first results that the locator page shows near one ZIP code; the page offers more and gives no total.
- `store`, filters: 4 services stand at fewer than five stores: Pharmacy Care Room (2), Vaccination Room (2), Rx in-store pickup (3), MinuteClinic® (4). The choice took every collected store that qualifies and offers one of them. The line on 24-hour opening, Pharmacy open 24 hours (3), is as thin; the choice did not count such lines as services, and one more store that qualifies prints this one. The other side is thin where nearly every store has a service: without COVID-19 testing 1, without COVID-19 vaccine 1, without Flu shots 1, without OTC Health Solutions 1, without Photo 1, without In-store pickup 2, without ATM inside 4. The check counts each store twice, once per seed, so it lists fewer of these.
- `store_hours` and `store_services` in 2026-12: only 3 of the 40 stores have a page of that month, the ones saved by hand. The newest archived page of the others is of 2026-08-19.
- `store_services` in 2025-02: the pages of that month show another list for 16 of the 40 stores than their newest pages, which the App uses for every month. `labels.json` names the difference of each store.
- `cash_price`, freshness: the price data are of the week of 2026-11-18, the day of the fixture's clock; they were read on 2026-12-24.

## Drawn examples

The check draws up to three records from the hash of `labels.json`. Each picture shows the part of the saved source that the record was read from beside the stored record. That part holds no personal data.

- [`d-donepezil-5`](examples/d-donepezil-5.png), mixed, from `label-d-donepezil-5`.
- [`hours-st-27-2026-01`](examples/hours-st-27-2026-01.png), real, from `store-pages-archive`, page `10530@20260115234924`.
- [`label-d-atorvastatin-40-2025-02`](examples/label-d-atorvastatin-40-2025-02.png), real, from `label-archive-d-atorvastatin-40-v12`.

## Why the check reads the files in `seeds/`

The check expects every record kind as a list of records with an ID of their own. `fixture.json` and `dataset.json` hold the delivered seeds, every record and every text, with these changes of shape:

- `medicines` is the seed's `drugs`; the label a medicine's facts cite stands once in `label`.
- `cash_prices` is a list with one record per medicine and quantity.
- Each store has a field with yes or no for each of the 21 services, beside its `services` list.
- Pharmacist notes and refusals stand in lists of their own, with the ID of their fill.
- `derived_from` and `derived_sha256` name the delivered seed and its hash. The lists by month are empty here.

`by-month.json` holds the lists by month and, in `other_values`, every text and number of `dataset/base.json` and `dataset/replay.json` that the two seeds don't have, so both leak scans read all the data an App loads. The tool turns the first two files back into their seeds and stops if one value differs. No App reads these files.

## Reproduce

From the repository root:

```sh
node apps/mendwell-pharmacy/evidence/tools/real-data.cjs --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/mendwell-pharmacy --html apps/mendwell-pharmacy/evidence/data/real-data-report.html > apps/mendwell-pharmacy/evidence/data/real-data-report.md
```
