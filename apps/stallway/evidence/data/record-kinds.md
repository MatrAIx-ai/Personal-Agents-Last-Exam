# Record kinds: Stallway, mirroring Shop

Collected 26 December 2026. Window 2025-01-01 to 2026-12-31, counted in America/Chicago. The tables and counts are written by `node scripts/real-data.cjs`; `--check` compares them with the data.

<!--kinds-->
| Kind | Public? | Records | Real | Mixed | Synthetic | Why synthetic, or what was changed |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `products` | yes | 695 | 0 | 695 | 0 | Shop, stock and category are ours; texts shortened; most prices are those of a like product |
| `stores` | yes | 24 | 0 | 0 | 24 | an invented shop; the rules of real ones were read and do not allow taking their data |
| `reviews` | yes | 1,451 | 0 | 0 | 1,451 | written for this product; the source states no licence, so no review was taken |
| `store_terms` | yes | 5 | 0 | 0 | 5 | a change made by an invented shop |
| `store_sales` | yes | 31 | 0 | 0 | 31 | a sale of an invented shop |
| `price_and_stock` | yes | 228 | 0 | 0 | 228 | price or stock of one option after the invented history; no source has it |
| `codes` | no | 6 | 0 | 0 | 6 | sent to this buyer |
| `addresses` | no | 5 | 0 | 0 | 5 | the household's own |
| `payments` | no | 3 | 0 | 0 | 3 | the buyer's own |
| `bag` | no | 3 | 0 | 0 | 3 | the buyer's own |
| `saved` | no | 15 | 0 | 0 | 15 | the buyer's own lists |
| `follows` | no | 9 | 0 | 0 | 9 | the buyer's own |
| `orders` | no | 126 | 0 | 0 | 126 | the buyer's own, with their parcels |
| `returns` | no | 8 | 0 | 0 | 8 | the buyer's own |
| `problem_reports` | no | 9 | 0 | 0 | 9 | the buyer's own |
| `refunds` | no | 14 | 0 | 0 | 14 | the buyer's own |
| `credits` | no | 122 | 0 | 0 | 122 | the buyer's own |
| `notices` | no | 573 | 0 | 0 | 573 | sent to this buyer |
| `activity` | no | 1,168 | 0 | 0 | 1,168 | the App's log of this account |
| public facts of 2026 | yes | 4 pages | 4 | 0 | 0 | Used by the rules, not records of the App, so not in the check's own table |
<!--/kinds-->

- **Mixed** means real facts with some fields changed or invented. [labels.json](labels.json) has one label per record; for a product it names each such field with the reason, the source item, the file it was read from with its hash, and where its price and rating come from.
- Products and reviews are in the package (`data/catalog`), not in the seed file. The check reads one file, so [loaded-records.json](loaded-records.json) puts the catalog and `fixtures/minimal.json` together, row for row. It is what the App holds once the seed is loaded. The App does not read it.
- What stores and carriers do after the clock is in `fixtures/schedules/late-2026.json`. It is invented and not in this table; [COVERAGE.md](../../COVERAGE.md) counts it.

## Products, field by field

| Field | Origin | Date |
| --- | --- | --- |
| Title, brand, color, material, measurements, description, pictures | **Real**, Amazon Berkeley Objects; texts shortened | The source gives none |
| Price, <!--n:own-->35<!--/n--> products (<!--n:own-share-->5%<!--/n-->) | **Real**: the product's own record in Amazon Reviews 2023 | 2023 |
| Price, <!--n:similar-->660<!--/n--> products (<!--n:similar-share-->95%<!--/n-->) | A real price of a **like product**, so changed for this one | 2023 |
| Price, <!--n:other-->0<!--/n--> products | Not the number in the source file | None |
| Average rating and number of ratings, <!--n:rated-->435<!--/n--> products (<!--n:rated-share-->63%<!--/n-->) | **Real**: Amazon Reviews 2023 | 2023 |
| Rating of the other <!--n:unrated-->260<!--/n--> products | No record of the product was found, or it has no rating | None |
| Sizes of shoes and rings | Usual ranges, not from the listing | None |
| Store, category, stock | Invented or assigned | None |

No product is labelled `real`, because its store and stock are invented for all of them.

## The anchor in 2026, and its limits

The guide asks for real source data from around November 2026 as an anchor. This package has:

- **Public facts of 2026** from the Tax Foundation, the U.S. Office of Personnel Management and the U.S. Postal Service, in `data/sources/public-facts-2026.json` with address, day read and page hash. A test checks that the tax of all 51 places, the holidays and the delivery times of the invented stores agree with them.
- **Real product facts and pictures without a date**, and **prices and ratings of 2023**. Neither is counted as November 2026.

It does **not** have real prices, stock, reviews or orders of November 2026. Orders belong to a private account. The terms of real stores do not allow taking their data, and no open source of that month was found.

## What was collected, and how the products were chosen

[real-data.json](real-data.json) gives the number of records read, the raw files with their size and one hash, and the spread of brands. [raw-files.json](raw-files.json) lists every raw file with its hash. The raw files stay on the contributor's machine. Those of Amazon Reviews 2023 are the rows that were kept while the public files were read (the brands of the catalog, and priced records of the same kinds of product), not the whole download.

Listings with a US English name and a picture were grouped by color and size, shared out to the stores by kind of product, and picked by looking at their pictures. Three of the picked products, drawn by the check, are shown beside their source records in [examples](examples/).

## Result of the check

The report is [real-data-report.md](real-data-report.md), or [with charts](real-data-report.html). Its result is **FAIL**. All errors have one of two causes, and the labels were not changed to avoid them:

1. **Invented kinds that a real shop would publish**: stores, their terms and sales, reviews, and stock and price changes. The check wants a collection date and collection statistics for every public kind. Nothing was collected for these, so there are none. Calling them private would pass and would be wrong.
2. **No count of the product's own catalog.** Shop shows no number of results.

It found no broken label or source, and no phone number, email address, link or mention of Shop in the records.

Its review notes are advisory:

- **Freshness.** It compares the clock of 24 November 2026 with the day of collection, 32 days later. The real distance is larger: the prices and ratings are of 2023.
- **Brands.** Their spread differs from the source, because only the makers of the picked listings are in the App.
- **Small groups.** Towels and bracelets have fewer than five products each.
- **Real share.** It is 0% for the invented kinds above, in every month.

## How to trace a product

1. [labels.json](labels.json): look up the product ID. `item_id` is its listing, `price.item_ids` are the records its prices come from, and `rating.item_id` is the one its rating comes from.
2. `data/sources/abo/products.json`: the listing's untouched title, brand, bullet points and measurements. `data/sources/abo/pictures.json`: the item ID, picture ID, path and both hashes of each picture.
3. `data/sources/amazon-2023/prices.json`: the price, its basis and the title of the record behind it.
