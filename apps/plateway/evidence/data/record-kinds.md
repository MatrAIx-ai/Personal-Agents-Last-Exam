# Record kinds: Plateway, mirroring DoorDash

Collected: 2026-12-08 (the six store pages and six searches), 2026-12-09 and 2026-12-12 (the archived copies of four of these pages), 2026-12-24 (101 list pages of 13 cities, 156 store pages for the service fee, the hours and more restaurants of New York, 17 pages of revenue offices). Seeds: `fixtures/minimal.json` (the task fixture, which the pages, the layout pairs and the workflow pictures show, clock 2026-11-18T12:00:00-05:00) and `dataset/full.json` (the delivery dataset at the end of its window; a Task loads a selection of it, clock 2027-01-01T00:00:00-05:00). Window: 2025-01-01 to 2026-12-31. Counting time zone: America/New_York.

This page, `real-data.json`, `labels.json` and the four files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds, `dataset/menus.json`, `dataset/restaurants.json`, `dataset/collection.json` and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The whole window, the pages with their hashes and the rules of reading are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- |
| restaurant | yes | yes | `src-r1-2026-12-08` to `src-r6-2026-12-08`; `src-dd-lists-2026`; `src-dd-searches-2026-12-08`; `src-dd-stores-2026` | 4,324 | 6 and 6; 2,128 listed | 0 / 2,140 / 0 / 0 |  |
| dish | yes | yes | the 24 `src-r...`; `src-dd-lists-2026`; `src-dd-searches-2026-12-08`; `src-dd-stores-2026` | 33,264 | 1,203 and 1,203; 8,508 of the listed restaurants | 8,508 / 2,406 / 0 / 0 |  |
| menu_section | yes | yes | the 24 `src-r...` | 2,399 | 2,752 by month | 400 / 21 / 2,331 / 0 |  |
| opening_hours | yes | yes | the 24 `src-r...` | 1,260 | 1,008 by month | 133 / 0 / 875 / 0 |  |
| store_rating | yes | yes | the 24 `src-r...` | 175 | 144 by month | 19 / 0 / 125 / 0 |  |
| service_fee_rate | yes | yes | the 24 `src-r...`; `src-dd-stores-2026` | 179 | 144 by month, 13 by city | 29 / 0 / 80 / 48 |  |
| tax_rate | yes | yes | `src-tax-2026` | 21 | 13 by city | 11 / 2 / 0 / 0 |  |
| delivery_fee | yes | yes | the 24 `src-r...` | 180 | 144 by month | 0 / 0 / 0 / 144 | No page or copy of the six stores shows a fee after the first order: signed out, each shows the first-order offer or $0. The App charges that $0, but a visitor's offer is not counted as a published fee in any month (see "Catalog"). |
| order | no | no |  |  | 60 and 195 | 0 / 0 / 0 / 255 | A person's orders are private. The App writes these while the dataset replays them. |
| order_line | no | no |  |  | 136 and 532 | 0 / 0 / 0 / 668 | What a person ordered is private. Each line names a dish of the menu at the price the App showed that day. |
| refund | no | no |  |  | 14 and 25 | 0 / 0 / 0 / 39 | A person's refunds are private. The App writes them from its own rules. |
| rating | no | no |  |  | 19 and 82 | 0 / 0 / 0 / 101 | The rating the account holder gave an order is theirs and invented. The ratings the pages print are in the kinds restaurant and store_rating; reviews were not read. |
| line_report | no | no |  |  | 6 and 9 | 0 / 0 / 0 / 15 | A report about an order line is between the account holder and the service. |
| notice | no | no |  |  | 146 and 611 | 0 / 0 / 0 / 757 | Notices about a person's orders are private. The App writes their text. |
| cart_line | no | no |  |  | 0 and 0 | 0 / 0 / 0 / 0 | A cart is private. It is empty in both seeds. |
| holder | no | no |  |  | 1 and 1 | 0 / 0 / 0 / 2 | The account holder is an invented person. |
| address | no | no |  |  | 6 and 6 | 0 / 0 / 0 / 12 | A person's addresses are private. The streets are invented. |
| delivery_zone | no | no |  |  | 15 and 15 | 0 / 0 / 0 / 30 | The App's own zones, which stand for distance. The pages publish no zone, only a number of minutes. The rates of a zone's city are public and are the kinds service_fee_rate and tax_rate. |
| payment_card | no | no |  |  | 3 and 3 | 0 / 0 / 0 / 6 | A person's payment cards are private. The numbers are test numbers. |

Two numbers stand for the fixture and the dataset. Both hold the same six whole menus with 1,203 dishes, at two clocks, so the check counts each of these twice: 2,140 restaurants where the App has 2,134, and 10,914 dishes where it has 9,711. The 2,128 listed restaurants, which have no whole menu, with their 8,508 dishes are the same in both; they stand once, in `seeds/cards.json`, and count once. Every page is cited by its address, its time and its SHA-256: the 24 store pages of the six in `dataset/menus.json`, the list pages and the searches in `dataset/restaurants.json`, the other store pages and the pages of the revenue offices in `dataset/collection.json`; a label's `page` is the ID there.

All public kinds are time-sensitive: menus, prices, hours, ratings, fees and rates change. The seeds' clocks, 2026-11-18 and 2027-01-01, are within 31 days of a collection, so the check has no note on freshness. The copies of the list pages are from 2026-10-03 to 2026-12-22: the fixture's clock lies before the copies of 523 of the 2,128 listed restaurants, and the seed shows these as they were seen later.

## What a label says

- `restaurant`: `mixed`. The name, the address, the cuisines (in the App's spelling), the price level and the rating are the page's, and so are the hours where the App has them; the short text of the six with a whole menu gives the page's facts in this package's words. The zones and how the minutes divide are the App's own, and so are the minutes of the 23 restaurants known from their own page alone, which prints none: the median of the New York cards stands there. `also` names the store page that gives the street, the dishes or the hours of a restaurant whose card stands elsewhere, and the fields it gives.
- `dish` of a listed restaurant: `real`. The name and the price are all that the record holds, and both are the page's.
- `dish` of the six whole menus: `mixed`, one record per dish, labelled from the last page that lists it: 957 dishes from the pages of 2026-12-08 and 246 from archived copies, which are off the menu at the seeds' clocks. Name, section and price are the page's. Descriptions give the page's facts in this package's own words (`rewritten`); names, sizes and prices are facts and stay as printed (`facts-only`). The allergen note and the sold-out mark are test data on every dish. 71 dishes have choices, the ones their printed words name (`dataset/options.json`). `fields` also names a missing description (213) and a price the page does not print, or prints only with Pickup chosen (48). 8 dishes of the 2026-12-08 pages, and 3 of a listed restaurant, are printed with a plus after the price (`price_with_plus`): it is the price before options, which the App shows with its plus and charges, because it has no option with a price for them; their labels say so.
- `menu_section`: a section with its dishes and their prices on the 15th of a month. `real` when a page of that month shows the section with exactly these dishes and prints every price with Delivery chosen; `mixed` (21) when a price is not printed or stands only on a page with Pickup chosen; `filled` when the page that shows it is of another date.
- `opening_hours`, `store_rating`, `service_fee_rate` of a restaurant: `real` when a page of that month shows the value, `filled` when it is carried from a page of another date.
- `service_fee_rate` of a restaurant, synthetic: The App charges 15% before 2026-09-19, the rate on every archived copy that prints one, but the only page of r-3 and r-5 is of 2026-12-08 and publishes 17%, so no page of those stores shows the earlier rate (42 store-months); for r-1 and r-2 in 2026-08 and r-1, r-2, r-4 and r-6 in 2026-09 the page that governs already publishes 17%. The rate is one rule of the city, but it is counted store by store and is not called filled on the strength of another store's copy. Pages of other New York stores print the earlier rate up to 2026-09-13 (dataset/CHARGES.md).
- `service_fee_rate` of a city: the rate that its zone holds, dated by the newest store page that prints it. 11 are `real`. 2 are `filled`: Philadelphia and Denver have no store page of that time, and the App takes the rate that every page outside New York prints.
- `tax_rate`: the city's published rate on prepared food. 11 are `real`. 2 are `mixed`: Chicago and Miami publish the parts on different pages, and the App has their sum (`dataset/CHARGES.md`).
- `delivery_fee`: counted as synthetic in every month. The App charges $0, which the pages of the six stores print to a visitor who is not signed in; a visitor's offer is not counted as a published fee. The kind stays public because the product shows a fee to everybody.

A filled value is not real. `based_on` names the page it is carried from. A filled section can hold a price its page does not print, or prints only with Pickup chosen: 151 of them do, and their `prices_not_from_delivery` lists the dishes by reason.

## By month, and how it relates to `dataset/COVERAGE.md`

The kinds by month cover the six whole menus. A listed restaurant was seen once: what its page gives is real in the month of the copy and filled in every other month; "Real and filled months" under "Listed restaurants" in `dataset/COVERAGE.md` counts them.

The file `seeds/by-month.json` holds what the App shows on the 15th of each month at 12:00: 2,752 sections with 22,938 dish prices, 1,008 hours of a restaurant on a weekday, and 144 each of ratings, service-fee rates and delivery fees; and beside them the 13 service-fee rates and the 13 tax rates by city. The instant and the rule are those of the first table under "Real share by record kind and month" in `dataset/COVERAGE.md`. `evidence/tools/real-data.cjs` replays the catalogue changes, counts again and stops if one number of one month differs.

| `dataset/COVERAGE.md` | Here | Both, over the 24 months |
| --- | --- | --- |
| Restaurants | `restaurant`, once and not by month; there a restaurant counts as real in a month that has a page of it, which the next table gives | 19 real, 125 filled of 144 |
| Menu sections | `menu_section`; real there is real or mixed here | 421 real, 2,331 filled of 2,752 |
| Dishes | the dishes inside `menu_section`; the records of `dish` stand for the seeds' clocks | 3,570 real, 19,368 filled of 22,938 |
| Prices | the prices inside `menu_section` | 3,504 real, 18,986 filled, 386 derived, 62 synthetic of 22,938 |
| Descriptions (text rewritten) | a field of `dish`; the earlier descriptions are in `dataset/replay.json` | 2,105 real, 15,591 filled, 5,242 synthetic of 22,938 |
| Hours (restaurant-days) | `opening_hours` | 133 real, 875 filled of 1,008 |
| Store ratings | `store_rating` | 19 real, 125 filled of 144 |
| Service-fee rate | `service_fee_rate` of a restaurant | 18 real, 78 filled, 48 synthetic of 144 |
| Delivery fees | `delivery_fee` | 0 real, 0 filled, 144 synthetic of 144 |

Why dishes are not records by month: 1,203 dishes would become 22,938 records, nearly all of them the same values again. The table gives their numbers by month; real and filled are divided by a slash.

| Month | Restaurants with a page of the month | Sections | Dishes | Prices | Prices derived / synthetic | Hours | Service-fee rate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 0 | 0 / 110 | 0 / 943 | 0 / 935 | 6 / 2 | 0 / 42 | 0 / 4 |
| 2025-02 | 0 | 0 / 110 | 0 / 943 | 0 / 935 | 6 / 2 | 0 / 42 | 0 / 4 |
| 2025-03 | 0 | 0 / 110 | 0 / 943 | 0 / 935 | 6 / 2 | 0 / 42 | 0 / 4 |
| 2025-04 | 0 | 0 / 110 | 0 / 943 | 0 / 935 | 6 / 2 | 0 / 42 | 0 / 4 |
| 2025-05 | 1 | 20 / 90 | 88 / 855 | 88 / 847 | 6 / 2 | 7 / 35 | 1 / 3 |
| 2025-06 | 0 | 0 / 110 | 0 / 943 | 0 / 935 | 6 / 2 | 0 / 42 | 0 / 4 |
| 2025-07 | 1 | 35 / 75 | 285 / 658 | 285 / 650 | 6 / 2 | 7 / 35 | 1 / 3 |
| 2025-08 | 0 | 0 / 110 | 0 / 943 | 0 / 935 | 6 / 2 | 0 / 42 | 0 / 4 |
| 2025-09 | 0 | 0 / 111 | 0 / 936 | 0 / 928 | 6 / 2 | 0 / 42 | 0 / 4 |
| 2025-10 | 3 | 66 / 47 | 602 / 340 | 600 / 333 | 6 / 3 | 21 / 21 | 3 / 1 |
| 2025-11 | 1 | 14 / 99 | 80 / 861 | 72 / 854 | 12 / 3 | 7 / 35 | 1 / 3 |
| 2025-12 | 2 | 57 / 61 | 575 / 420 | 572 / 405 | 15 / 3 | 14 / 28 | 1 / 3 |
| 2026-01 | 0 | 0 / 118 | 0 / 972 | 0 / 957 | 12 / 3 | 0 / 42 | 0 / 4 |
| 2026-02 | 2 | 38 / 81 | 342 / 626 | 341 / 610 | 14 / 3 | 14 / 28 | 2 / 2 |
| 2026-03 | 1 | 17 / 101 | 280 / 701 | 247 / 684 | 47 / 3 | 7 / 35 | 1 / 3 |
| 2026-04 | 1 | 39 / 79 | 285 / 696 | 285 / 646 | 47 / 3 | 7 / 35 | 1 / 3 |
| 2026-05 | 0 | 0 / 118 | 0 / 981 | 0 / 931 | 47 / 3 | 0 / 42 | 0 / 4 |
| 2026-06 | 1 | 15 / 103 | 76 / 905 | 66 / 865 | 47 / 3 | 7 / 35 | 1 / 3 |
| 2026-07 | 0 | 0 / 118 | 0 / 981 | 0 / 931 | 47 / 3 | 0 / 42 | 0 / 4 |
| 2026-08 | 0 | 0 / 110 | 0 / 907 | 0 / 891 | 14 / 2 | 0 / 42 | 0 / 2 |
| 2026-09 | 0 | 0 / 120 | 0 / 957 | 0 / 948 | 6 / 3 | 0 / 42 | 0 / 0 |
| 2026-10 | 0 | 0 / 120 | 0 / 957 | 0 / 948 | 6 / 3 | 0 / 42 | 0 / 6 |
| 2026-11 | 0 | 0 / 120 | 0 / 957 | 0 / 948 | 6 / 3 | 0 / 42 | 0 / 6 |
| 2026-12 | 6 | 120 / 0 | 957 / 0 | 948 / 0 | 6 / 3 | 42 / 0 | 6 / 0 |

The pages of r-1, r-2, r-4, r-6 have archived copies; the other two restaurants have only the page of 2026-12-08, so their earlier months are filled from it. Before 2026-12 most of what the App shows is filled.

## Local collection

| Record kind | Records | From | By month | Raw files | Size in bytes | SHA-256 of the sorted raw file list |
| --- | --- | --- | --- | --- | --- | --- |
| restaurant | 4,324 | cards of the saved searches 336; cards of the list pages 3,832; other store pages 156 | 2026-01 8, 2026-02 11, 2026-03 11, 2026-04 10, 2026-05 4, 2026-06 30, 2026-07 15, 2026-08 1, 2026-09 6, 2026-10 1,821, 2026-11 1,281, 2026-12 1,126 | 258 | 1,432,194,290 | `6925788af0db41de7759229cbde0790ba18d7ed8ed98d592690e197798dabbf3` |
| dish | 33,264 | the store pages of the six and their archived copies 4,465; cards of the saved searches 707; cards of the list pages 13,305; other store pages 14,787 | 2025-05 88, 2025-07 285, 2025-10 1,249, 2025-11 80, 2025-12 575, 2026-01 658, 2026-02 1,660, 2026-03 1,262, 2026-04 1,273, 2026-05 675, 2026-06 2,102, 2026-07 1,078, 2026-08 45, 2026-09 823, 2026-10 12,018, 2026-11 4,600, 2026-12 4,793 | 276 | 1,444,866,264 | `8b69cca942eaff8718feb9ec5921ab85d9333fc56572496edc74e78310bfd2b3` |
| menu_section | 2,399 | the store pages of the six and their archived copies 497; other store pages 1,902 | 2025-05 20, 2025-07 35, 2025-10 126, 2025-11 14, 2025-12 57, 2026-01 89, 2026-02 193, 2026-03 128, 2026-04 173, 2026-05 53, 2026-06 307, 2026-07 167, 2026-08 8, 2026-09 108, 2026-10 703, 2026-11 46, 2026-12 172 | 175 | 821,998,144 | `3d35e8a53da85835a158f4dddd244b37560966a7158cc1ee64fb0b47756d37eb` |
| opening_hours | 1,260 | the store pages of the six and their archived copies 168; other store pages 1,092 | 2025-05 7, 2025-07 7, 2025-10 49, 2025-11 7, 2025-12 14, 2026-01 56, 2026-02 98, 2026-03 84, 2026-04 77, 2026-05 28, 2026-06 217, 2026-07 105, 2026-08 7, 2026-09 42, 2026-10 371, 2026-11 21, 2026-12 70 | 175 | 821,998,144 | `3d35e8a53da85835a158f4dddd244b37560966a7158cc1ee64fb0b47756d37eb` |
| store_rating | 175 | the store pages of the six and their archived copies 24; other store pages 151 | 2025-05 1, 2025-07 1, 2025-10 7, 2025-11 1, 2025-12 2, 2026-01 8, 2026-02 14, 2026-03 12, 2026-04 11, 2026-05 4, 2026-06 28, 2026-07 14, 2026-08 1, 2026-09 6, 2026-10 53, 2026-11 2, 2026-12 10 | 170 | 809,433,817 | `184aa98f77066386eacf86633e3dadec82d0e3eb8d0b0bfc7e2f68a90be83a1c` |
| service_fee_rate | 179 | the store pages of the six and their archived copies 23; other store pages 156 | 2025-05 1, 2025-07 1, 2025-10 7, 2025-11 1, 2025-12 1, 2026-01 8, 2026-02 14, 2026-03 12, 2026-04 11, 2026-05 4, 2026-06 31, 2026-07 15, 2026-08 1, 2026-09 6, 2026-10 53, 2026-11 3, 2026-12 10 | 174 | 821,583,465 | `a054bbb9fef2882c89a79aa7826f4eb3dc1364c48360edcbd0b1e3cd792a9ec8` |
| tax_rate | 21 | pages of revenue offices 21 | 2026-12 21 | 17 | 6,411,827 | `dbfb6c5400c239c894eca6ce59682602ca5706623d2e0eebf93f902a1dd18f0c` |
| delivery_fee | 180 | the store pages of the six and their archived copies 24; other store pages 156 | 2025-05 1, 2025-07 1, 2025-10 7, 2025-11 1, 2025-12 2, 2026-01 8, 2026-02 14, 2026-03 12, 2026-04 11, 2026-05 4, 2026-06 31, 2026-07 15, 2026-08 1, 2026-09 6, 2026-10 53, 2026-11 3, 2026-12 10 | 175 | 821,998,144 | `3d35e8a53da85835a158f4dddd244b37560966a7158cc1ee64fb0b47756d37eb` |

What counts as one record:

- restaurant: one record per store and source: the stores on the cards of the list pages, those on the cards of the saved searches and beside the six store pages, and those of the other store pages. A store on several cards of one source counts once.
- dish: one record per dish on each store page, so a dish on five copies of a page counts five times, up to four per store of the list pages, and each different dish on the cards of the saved searches.
- menu_section: one record per section on each store page, without the popularity section.
- opening_hours: one record per store page and weekday, from the hours in which the store takes orders.
- store_rating: one record per store page; one store prints 0 ratings.
- service_fee_rate: one record per store page that prints the rate.
- tax_rate: one record per city and page of a revenue office.
- delivery_fee: one record per store page: the fee line of its header.

The month is the date the page shows, not the date it was fetched. The searches and the pages of the revenue offices have no date of their own and count in the month of their collection.

The names, addresses and brands are the published ones, so no field of a public kind holds a value that has to stay out of the seeds, and `identifying_fields` is empty for every kind. The check itself looks for phone numbers, e-mail addresses, links and DoorDash's address in every other text. The addresses of the pages stand in the dataset files as citations and are not among the texts it reads. The reviews on the pages were not read.

Read and not used: 9 more archived copies of the six. They are not in the numbers above.

- r-2, 2025-10-19: an earlier copy of a New York date whose later copy is used.
- r-6, 2025-10-24: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-10-28: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-10-30: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-22: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-26: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-28: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2025-12-30: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.
- r-6, 2026-01-02: seen with Pickup chosen; this store's pickup prices are lower than its delivery prices, and the App only delivers.

How the seeds' records were chosen: Listed restaurants: the 100 list pages hold 4,714 cards of 3,832 stores; every one of the 2,036 that meet the written conditions is in the seeds, with the first four dishes of its card that have a price, a dish that a card prints twice with the same price only once; no quota, no choice by hand (dataset/COVERAGE.md, "Listed restaurants"). Under the same conditions 69 more of New York come from the first pages of six searches of December 8, 2026 and 23 from their own archived store pages, found in the Internet Archive's index. The six whole menus: near one address in New York, six searches (Thai, Noodles, Mediterranean, Mexican, Bakery, Indian); from each, one store that is not a national chain, by a fixed rule that does not look at its data. Their dishes and sections: every one on the six pages of December 8, 2026 and on 18 archived copies of four of them, except the popularity section, which repeats dishes. Of a store's copies of one New York date the later is used, and copies seen with Pickup chosen are left out where a store's pickup prices differ. Five copies of two other stores were seen with Pickup chosen too and are used; a price that stands only on them is derived, not real (dataset/COVERAGE.md, "Catalog"). Months: the state on the 15th at 12:00, the instant dataset/COVERAGE.md counts. City rates: every city of the list pages.

The product's own count: DoorDash gives a number of results with a search, for the address and the moment of that search. The page shows it above the cards once a filter is on; without a filter it stands only in the data that the page carries. The searches without a filter were near an address in New York, those with one near other addresses. Beside it stand what the App's own search finds for the same word and filter at its New York address, and the restaurants with that cuisine there and in all its cities. The search looks at names, cuisines, printed words and dishes, so it finds more than the cuisine has.

| Search | Filter | DoorDash | Seen (UTC) | The App's own search, New York address | Restaurants of the cuisine, New York address | Restaurants of the cuisine, all cities |
| --- | --- | --- | --- | --- | --- | --- |
| Thai | none | 1799 results | 2026-12-09 | 18 | 16 | 33 |
| Noodles | none | 1671 results | 2026-12-09 | 21 | 14 | 33 |
| Mediterranean | none | 1925 results | 2026-12-09 | 20 | 18 | 52 |
| Mexican | none | 2080 results | 2026-12-09 | 34 | 31 | 281 |
| Bakery | none | 1525 results | 2026-12-09 | 45 | 40 | 88 |
| Indian | none | 681 results | 2026-12-09 | 8 | 7 | 61 |
| Pizza | Over 4.5 | 44 results | 2026-11-30 | 28 | 19 | 123 |
| Pizza | Over 4.5 | 52 results | 2026-11-30 | 28 | 19 | 123 |
| Pizza | Fastest | 21 results | 2026-11-30 | 12 | 11 | 55 |
| Pizza | Fastest | 14 results | 2026-11-30 | 12 | 11 | 55 |

None of the list pages has a number of results, so the other cuisines and the cities have none beside them.

## Advisory notes and exceptions

- restaurant, filters: the check counts one value per record. A restaurant has up to three `cuisines`, and the App filters by all of them, so this field is not declared as a filter there. Counted as the App does, every one of the 80 cuisines, every city, price level and rating has at least five restaurants ("Restaurants for each value of a filter" in `dataset/COVERAGE.md`).
- delivery_fee, all months below 80%: No page or copy of the six stores shows a fee after the first order: signed out, each shows the first-order offer or $0. The App charges that $0, but a visitor's offer is not counted as a published fee in any month (see "Catalog"). The kind stays public, so the share in the report's heading counts these records against the dataset.
- service_fee_rate, 21 months of the six restaurants below 80%: the reason is given above.

## Drawn examples

The check draws up to three records from the hash of `labels.json`. Each picture shows the saved page beside the stored record: the restaurant's card or the head of its store page, cut out of the page as a browser without a network draws it from the raw file, and under it the part of the page's own data that the record was read from, with the page's field names. The photos of the page are left out, and on a page of the contributor's own visits the distance from the address of the visit; no review, name of a person or address of a visit is in it. A description stands there in the page's words; the dataset records hold a text rewritten from its facts, and only a bare fact, such as a size, can read the same.

- [`mi-116`](examples/mi-116.png), mixed, from `src-r2-2026-12-08`.
- [`mi-1913-2`](examples/mi-1913-2.png), real, from `src-dd-lists-2026`.
- [`r-1639`](examples/r-1639.png), mixed, from `src-dd-lists-2026`.

## Why the check reads the files in `seeds/`

The check expects every record kind as a list of records with an ID of their own. `fixture.json` and `dataset.json` hold the delivered seeds, every record and every text, with these changes of shape:

- Order lines, reports, refunds and ratings stand in lists of their own, with the ID of their order or line, instead of inside the order.
- The listed restaurants are in `cards.json`. Their dishes (`popular` of a restaurant: a name, a price and, where the page prints one, its plus) stand there in a list of dishes, with the IDs under which the App shows them.
- `holders` is a list of the one account holder.
- `derived_from` names the delivered seed; its hash is in `real-data.json`. The lists by month and by city are empty here.

`by-month.json` holds the lists by month and by city and, in `other_values`, every text and number of the records of `dataset/base.json`, `dataset/replay.json`, `dataset/menus.json`, `dataset/restaurants.json`, `dataset/options.json` that the two seeds don't have, so the check reads all delivered dataset files. Hashes and the lists of the cited pages are left out. The tool puts `fixture.json` and `dataset.json` together with `cards.json` again and stops if one value differs from the two seeds. No App reads these files.

## Reproduce

From the repository root:

```sh
node apps/plateway/evidence/tools/real-data.cjs --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/plateway --html apps/plateway/evidence/data/real-data-report.html > apps/plateway/evidence/data/real-data-report.md
```
