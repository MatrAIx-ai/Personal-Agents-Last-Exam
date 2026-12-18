# Record kinds: Plateway, mirroring DoorDash

Collected: 2026-12-08 (the six store pages, the search lists and the home feed), 2026-12-09 and 2026-12-12 (the archived copies). Seeds: `fixtures/minimal.json` (the task fixture, which the pages, the layout pairs and the workflow pictures show, clock 2026-11-18T12:00:00-05:00) and `dataset/full.json` (the delivery dataset at the end of its window; a Task loads a selection of it, clock 2027-01-01T00:00:00-05:00). Window: 2025-01-01 to 2026-12-31. Counting time zone: America/New_York.

This page, `real-data.json`, `labels.json` and the three files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds, `dataset/menus.json` and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The whole window, the pages with their hashes and the rules of reading are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- |
| restaurant | yes | yes | `observed-menus` | 330 | 6 and 6 | 0 / 12 / 0 / 0 |  |
| dish | yes | yes | `observed-menus`; 18 archived copies, `archived-menu-...` | 4,465 | 1,203 and 1,203 | 0 / 2,406 / 0 / 0 |  |
| menu_section | yes | yes | `observed-menus`; 18 archived copies, `archived-menu-...` | 497 | 2,752 by month | 382 / 39 / 2,331 / 0 |  |
| opening_hours | yes | yes | `observed-menus`; 18 archived copies, `archived-menu-...` | 168 | 1,008 by month | 133 / 0 / 875 / 0 |  |
| store_rating | yes | yes | `observed-menus`; 18 archived copies, `archived-menu-...` | 24 | 144 by month | 19 / 0 / 125 / 0 |  |
| service_fee_rate | yes | yes | `observed-menus`; 18 archived copies, `archived-menu-...` | 23 | 144 by month | 18 / 0 / 84 / 42 |  |
| delivery_fee | yes | yes | `observed-menus`; 18 archived copies, `archived-menu-...` | 24 | 144 by month | 0 / 0 / 0 / 144 | No page or copy shows a store's standard delivery fee: signed out, each shows the first-order offer or $0, so the App's fee is synthetic in every month, and no other date has one to carry in (see "Catalog"). |
| order | no | no |  |  | 60 and 198 | 0 / 0 / 0 / 258 | A person's orders are private. The App writes these while the dataset replays them. |
| order_line | no | no |  |  | 124 and 549 | 0 / 0 / 0 / 673 | What a person ordered is private. Each line names a dish of the menu at the price the App showed that day. |
| refund | no | no |  |  | 9 and 36 | 0 / 0 / 0 / 45 | A person's refunds are private. The App writes them from its own rules. |
| rating | no | no |  |  | 25 and 72 | 0 / 0 / 0 / 97 | The rating the account holder gave an order is theirs. The ratings the store pages print are the kind store_rating; reviews were not read. |
| line_report | no | no |  |  | 4 and 13 | 0 / 0 / 0 / 17 | A report about an order line is between the account holder and the service. |
| notice | no | no |  |  | 147 and 618 | 0 / 0 / 0 / 765 | Notices about a person's orders are private. The App writes their text. |
| cart_line | no | no |  |  | 0 and 0 | 0 / 0 / 0 / 0 | A cart is private. It is empty in both seeds. |
| holder | no | no |  |  | 1 and 1 | 0 / 0 / 0 / 2 | The account holder is an invented person. |
| address | no | no |  |  | 3 and 3 | 0 / 0 / 0 / 6 | A person's addresses are private. The streets are invented. |
| delivery_zone | no | no |  |  | 3 and 3 | 0 / 0 / 0 / 6 | The App's own zones, which stand for distance. The pages publish no zone, only an estimate for the address in the session. |
| payment_card | no | no |  |  | 3 and 3 | 0 / 0 / 0 / 6 | A person's payment cards are private. The numbers are test numbers. |

Two numbers stand for the fixture and the dataset. Both hold the same six restaurants and 1,203 dishes, so the check counts each of these twice. No source has a page address here, because an address would pair an App restaurant with a real store; `dataset/menus.json` gives each page an opaque reference and its hash, and the addresses can be given to reviewers on request.

All public kinds are time-sensitive: menus, prices, hours, ratings and fees change. The seeds' clocks, 2026-11-18 and 2027-01-01, are within 31 days of the collection, so the check has no note on freshness.

## What a label says

- `restaurant`: `mixed`. The menu, the order hours and the rating are the store page's. The name is invented and replaces the store's; the tags, delivery fee, preparation time, zones and paused mark are the App's own.
- `dish`: `mixed`, one record per dish, labelled from the last page that lists it: 957 dishes from the pages of 2026-12-08 and 246 from archived copies, which are off the menu at the seeds' clocks. Name, section and price are the page's. Descriptions give the page's facts in this package's own words (`rewritten`); names, sizes and prices are facts and stay as printed (`facts-only`). Allergens, option groups and the sold-out mark are synthetic on every dish. `fields` also names a replaced brand, restaurant or person name (119 dish names, 31 dishes by their section), a missing description (206) and a price the page does not print, or prints only with Pickup chosen (50). 8 dishes of the 2026-12-08 pages are printed with a plus after the price: it is the price before options, which the App charges, because it has no such option for them; their reasons say so.
- `menu_section`: a section with its dishes and their prices on the 15th of a month. `real` when a page of that month shows the section with exactly these dishes and prints every price with Delivery chosen; `mixed` (39) when the section's name is shortened or a brand name in it replaced, or a price is not printed or stands only on a page with Pickup chosen; `filled` when the page that shows it is of another date.
- `opening_hours`, `store_rating`, `service_fee_rate`: `real` when a page of that month shows the value, `filled` when it is carried from a page of another date.
- `service_fee_rate`, synthetic: The App charges 15% before 2026-09-04, the rate on every archived copy that prints one, but the only page of r-3 and r-5 is of 2026-12-08 and publishes 17%, so no page of those stores shows the earlier rate (40 store-months); for r-1 in 2026-08 and r-2 in 2026-08 the page that governs already publishes 17%. The rate is one rule of the whole service, but it is counted store by store and is not called filled on the strength of another store's copy.
- `delivery_fee`: synthetic in every month. The pages show an offer, never a standard fee. The kind stays public because the product shows a fee to everybody.

A filled value is not real. `based_on` names the page it is carried from. A filled section can hold a price its page does not print, or prints only with Pickup chosen: 225 of them do, and their `prices_not_from_delivery` lists the dishes by reason, among them the 7 synthetic price changes.

## By month, and how it relates to `dataset/COVERAGE.md`

The file `seeds/by-month.json` holds what the App shows on the 15th of each month at 12:00: 2,752 sections with 22,938 dish prices, 1,008 hours of a restaurant on a weekday, and 144 each of ratings, service-fee rates and delivery fees. The instant and the rule are those of the first table under "Real share by record kind and month" in `dataset/COVERAGE.md`. `evidence/tools/real-data.cjs` replays the catalogue changes, counts again and stops if one number of one month differs.

| `dataset/COVERAGE.md` | Here | Both, over the 24 months |
| --- | --- | --- |
| Restaurants | `restaurant`, once and not by month; there a restaurant counts as real in a month that has a page of it, which the next table gives | 19 real, 125 filled of 144 |
| Menu sections | `menu_section`; real there is real or mixed here | 421 real, 2,331 filled of 2,752 |
| Dishes | the dishes inside `menu_section`; the records of `dish` stand for the seeds' clocks | 3,570 real, 19,368 filled of 22,938 |
| Prices | the prices inside `menu_section` | 3,502 real, 18,895 filled, 386 derived, 155 synthetic of 22,938 |
| Descriptions (text rewritten) | a field of `dish`; the earlier descriptions are in `dataset/replay.json` | 2,122 real, 15,750 filled, 5,066 synthetic of 22,938 |
| Hours (restaurant-days) | `opening_hours` | 133 real, 875 filled of 1,008 |
| Store ratings | `store_rating` | 19 real, 125 filled of 144 |
| Service-fee rate | `service_fee_rate` | 18 real, 84 filled, 42 synthetic of 144 |
| Delivery fees | `delivery_fee` | 0 real, 0 filled, 144 synthetic of 144 |

Why dishes are not records by month: 1,203 dishes would become 22,938 records, nearly all of them the same values again. The table gives their numbers by month; real and filled are divided by a slash.

| Month | Restaurants with a page of the month | Sections | Dishes | Prices | Prices derived / synthetic | Hours | Service-fee rate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 0 | 0 / 110 | 0 / 943 | 0 / 930 | 6 / 7 | 0 / 42 | 0 / 4 |
| 2025-02 | 0 | 0 / 110 | 0 / 943 | 0 / 930 | 6 / 7 | 0 / 42 | 0 / 4 |
| 2025-03 | 0 | 0 / 110 | 0 / 943 | 0 / 930 | 6 / 7 | 0 / 42 | 0 / 4 |
| 2025-04 | 0 | 0 / 110 | 0 / 943 | 0 / 930 | 6 / 7 | 0 / 42 | 0 / 4 |
| 2025-05 | 1 | 20 / 90 | 88 / 855 | 88 / 842 | 6 / 7 | 7 / 35 | 1 / 3 |
| 2025-06 | 0 | 0 / 110 | 0 / 943 | 0 / 930 | 6 / 7 | 0 / 42 | 0 / 4 |
| 2025-07 | 1 | 35 / 75 | 285 / 658 | 285 / 645 | 6 / 7 | 7 / 35 | 1 / 3 |
| 2025-08 | 0 | 0 / 110 | 0 / 943 | 0 / 930 | 6 / 7 | 0 / 42 | 0 / 4 |
| 2025-09 | 0 | 0 / 111 | 0 / 936 | 0 / 923 | 6 / 7 | 0 / 42 | 0 / 4 |
| 2025-10 | 3 | 66 / 47 | 602 / 340 | 600 / 328 | 6 / 8 | 21 / 21 | 3 / 1 |
| 2025-11 | 1 | 14 / 99 | 80 / 861 | 72 / 849 | 12 / 8 | 7 / 35 | 1 / 3 |
| 2025-12 | 2 | 57 / 61 | 575 / 420 | 572 / 400 | 15 / 8 | 14 / 28 | 1 / 3 |
| 2026-01 | 0 | 0 / 118 | 0 / 972 | 0 / 952 | 12 / 8 | 0 / 42 | 0 / 4 |
| 2026-02 | 2 | 38 / 81 | 342 / 626 | 341 / 605 | 14 / 8 | 14 / 28 | 2 / 2 |
| 2026-03 | 1 | 17 / 101 | 280 / 701 | 247 / 679 | 47 / 8 | 7 / 35 | 1 / 3 |
| 2026-04 | 1 | 39 / 79 | 285 / 696 | 285 / 641 | 47 / 8 | 7 / 35 | 1 / 3 |
| 2026-05 | 0 | 0 / 118 | 0 / 981 | 0 / 926 | 47 / 8 | 0 / 42 | 0 / 4 |
| 2026-06 | 1 | 15 / 103 | 76 / 905 | 66 / 863 | 47 / 5 | 7 / 35 | 1 / 3 |
| 2026-07 | 0 | 0 / 118 | 0 / 981 | 0 / 929 | 47 / 5 | 0 / 42 | 0 / 4 |
| 2026-08 | 0 | 0 / 110 | 0 / 907 | 0 / 889 | 14 / 4 | 0 / 42 | 0 / 2 |
| 2026-09 | 0 | 0 / 120 | 0 / 957 | 0 / 948 | 6 / 3 | 0 / 42 | 0 / 6 |
| 2026-10 | 0 | 0 / 120 | 0 / 957 | 0 / 948 | 6 / 3 | 0 / 42 | 0 / 6 |
| 2026-11 | 0 | 0 / 120 | 0 / 957 | 0 / 948 | 6 / 3 | 0 / 42 | 0 / 6 |
| 2026-12 | 6 | 120 / 0 | 957 / 0 | 946 / 0 | 6 / 5 | 42 / 0 | 6 / 0 |

The pages of r-1, r-2, r-4, r-6 have archived copies; the other two restaurants have only the page of 2026-12-08, so their earlier months are filled from it. Before 2026-12 most of what the App shows is filled.

## Local collection

| Record kind | Records | From the pages of 2026-12-08 | From archived copies | By month | Raw files | Size in bytes | SHA-256 of the sorted raw file list |
| --- | --- | --- | --- | --- | --- | --- | --- |
| restaurant | 330 | 330 | 0 | 2026-12 330 | 2 | 763,315,551 | `03f4f1127804f2b1f592aecbaf1854ec0b7e5e3f158b0ea230c7c309a9d65878` |
| dish | 4,465 | 957 | 3,508 | 2025-05 88, 2025-07 285, 2025-10 1,249, 2025-11 80, 2025-12 575, 2026-02 590, 2026-03 280, 2026-04 285, 2026-06 76, 2026-12 957 | 19 | 406,576,345 | `1b511692dc3232155a312ec295f9c3209e8ef2945a0081167d1727c60b216a7d` |
| menu_section | 497 | 120 | 377 | 2025-05 20, 2025-07 35, 2025-10 126, 2025-11 14, 2025-12 57, 2026-02 54, 2026-03 17, 2026-04 39, 2026-06 15, 2026-12 120 | 19 | 406,576,345 | `1b511692dc3232155a312ec295f9c3209e8ef2945a0081167d1727c60b216a7d` |
| opening_hours | 168 | 42 | 126 | 2025-05 7, 2025-07 7, 2025-10 49, 2025-11 7, 2025-12 14, 2026-02 21, 2026-03 7, 2026-04 7, 2026-06 7, 2026-12 42 | 19 | 406,576,345 | `1b511692dc3232155a312ec295f9c3209e8ef2945a0081167d1727c60b216a7d` |
| store_rating | 24 | 6 | 18 | 2025-05 1, 2025-07 1, 2025-10 7, 2025-11 1, 2025-12 2, 2026-02 3, 2026-03 1, 2026-04 1, 2026-06 1, 2026-12 6 | 19 | 406,576,345 | `1b511692dc3232155a312ec295f9c3209e8ef2945a0081167d1727c60b216a7d` |
| service_fee_rate | 23 | 6 | 17 | 2025-05 1, 2025-07 1, 2025-10 7, 2025-11 1, 2025-12 1, 2026-02 3, 2026-03 1, 2026-04 1, 2026-06 1, 2026-12 6 | 18 | 406,161,666 | `bd8842575ca46852f06874484e857ad18aa6fe5f82bb581dd8f9675f4d92fdb3` |
| delivery_fee | 24 | 6 | 18 | 2025-05 1, 2025-07 1, 2025-10 7, 2025-11 1, 2025-12 2, 2026-02 3, 2026-03 1, 2026-04 1, 2026-06 1, 2026-12 6 | 19 | 406,576,345 | `1b511692dc3232155a312ec295f9c3209e8ef2945a0081167d1727c60b216a7d` |

What counts as one record:

- restaurant: one record per store on the cards of the saved search lists and home feed and on the six store pages.
- dish: one record per dish on each of the 24 store pages (6 of December 2026, 18 archived copies), so a dish on five copies counts five times.
- menu_section: one record per section on each page, without the popularity section.
- opening_hours: one record per page and weekday, from the hours in which the store takes orders.
- store_rating: one record per page; one store prints 0 ratings.
- service_fee_rate: one record per page that prints the rate.
- delivery_fee: one record per page: the fee line of its header, which is the first-order offer on every one.

The pages of 2026-12-08 are in two saved browser sessions, one with the searches and one with the six store pages. The month is the date the page shows, not the date it was fetched.

The scan searches for the real names, numbers and addresses of the collected stores, and for each brand, restaurant and person name that was replaced. Two of the 330 store names are ordinary menu words that the stores' own menus print. They would hit by chance, so the scan leaves them out: they stand in 72 texts of the three files, and each dish name among these was compared with the page that prints it.

Read and not used: 9 more archived copies. They are not in the numbers above.

- r-2, 2025-10-19: an earlier copy of a New York date whose later copy is used.
- r-6, 2025-10-24: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-10-28: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-10-30: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-22: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-26: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-28: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-30: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2026-01-02: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.

How the seeds' records were chosen: Restaurants: in one delivery area, six searches (Thai, Noodles, Mediterranean, Mexican, Bakery, Indian); from each, one store that is not a national chain, by a fixed rule that does not look at its data. Dishes and sections: every one on the six pages of December 8, 2026 and on 18 archived copies of four of them, except the popularity section, which repeats dishes. Of a store's copies of one New York date the later is used, and copies seen with Pickup chosen are left out where a store's pickup prices differ. Five copies of two other stores were seen with Pickup chosen too and are used; a price that stands only on them is derived, not real (dataset/COVERAGE.md, "Catalog"). Months: the state on the 15th at 12:00, the instant dataset/COVERAGE.md counts.

The product's own count: each saved search page prints its number of results. Thai 1,799, Noodles 1,671, Mediterranean 1,925, Mexican 2,080, Bakery 1,525, Indian 681 (2026-12-08, one delivery area). A result can stand in several searches. The App has six restaurants on purpose: each has its full menu, 957 dishes on sale at the seeds' clocks, and no more restaurants were asked for.

## Advisory notes and exceptions

- restaurant, filter `cuisine`: one restaurant for each value, below the five the check suggests, for the reason above. `cuisine` is the first of the restaurant's `cuisines`; the App filters by all of them.
- restaurant.cuisine: the six are one per search, not a sample of the 330 stores collected, so the two distributions differ. On the cards the value is the first tag the store carries.
- delivery_fee, all months below 80%: No page or copy shows a store's standard delivery fee: signed out, each shows the first-order offer or $0, so the App's fee is synthetic in every month, and no other date has one to carry in (see "Catalog"). The kind stays public, so the share in the report's heading counts these records against the dataset.
- service_fee_rate, 20 months below 80%: the reason is given above.

## Drawn examples

The check draws up to three records from the hash of `labels.json`. Each picture shows the part of the saved page's own data the record was read from, with the page's field names, beside the stored record. A store, brand or person name is covered; no address, logo or photo is in it. A description stands there in the page's words; the dataset records hold a text rewritten from its facts, and only a bare fact, such as a size, can read the same.

- [`mi-537`](examples/mi-537.png), mixed, from `observed-menus`.
- [`mi-74`](examples/mi-74.png), mixed, from `observed-menus`.
- [`mi-856`](examples/mi-856.png), mixed, from `observed-menus`.

## Why the check reads the files in `seeds/`

The check expects every record kind as a list of records with an ID of their own. `fixture.json` and `dataset.json` hold the delivered seeds, every record and every text, with these changes of shape:

- Order lines, reports, refunds and ratings stand in lists of their own, with the ID of their order or line, instead of inside the order.
- `holders` is a list of the one account holder.
- Each restaurant has `cuisine`, the first of its `cuisines`.
- `derived_from` and `derived_sha256` name the delivered seed and its hash. The lists by month are empty here.

`by-month.json` holds the lists by month and, in `other_values`, every text and number of `dataset/base.json`, `dataset/replay.json`, `dataset/menus.json` that the two seeds don't have, so both leak scans read all delivered dataset files. Hashes are left out. The tool turns the first two files back into their seeds and stops if one value differs. No App reads these files.

## Reproduce

From the repository root:

```sh
node apps/plateway/evidence/tools/real-data.cjs --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/plateway --html apps/plateway/evidence/data/real-data-report.html > apps/plateway/evidence/data/real-data-report.md
```
