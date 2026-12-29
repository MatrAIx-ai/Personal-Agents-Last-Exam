# Data

## What is real and what is not

| Part | Where | Origin |
| --- | --- | --- |
| Product title, brand, color, size, material, measurements, description | `sources/abo/products.json`, used in `catalog/products.json` | **Real**, shortened. The size ranges of shoes and rings are usual ones, not from the listing |
| Pictures | `sources/abo/pictures.json`, files in `../gui/public/pics/` | **Real**, trimmed and made smaller |
| Sales tax, holidays, postal times of 2026 | `sources/public-facts-2026.json` | **Real**, read on 26 December 2026 |
| Stores and their terms | `editorial/stores.cjs` | Invented, written one by one |
| Price, <!--n:own-->35<!--/n--> products (<!--n:own-share-->5%<!--/n-->) | `sources/amazon-2023/prices.json`, basis `own` | **Real**, of 2023: asked for this product |
| Price, <!--n:similar-->660<!--/n--> products (<!--n:similar-share-->95%<!--/n-->) | Same file, basis `similar` | A real price of 2023, but **of a like product**, which is named beside it |
| Average rating and number of ratings, <!--n:rated-->435<!--/n--> products | Same file, `rating` | **Real**, of 2023. The other <!--n:unrated-->260<!--/n--> products have none |
| Stock | `catalog/products.json` | Invented: no source has it |
| <!--n:reviews-->1,451<!--/n--> reviews | `editorial/reviews.json` | Invented, written one by one for their product |
| People, orders, parcels, returns, credit, notices | `editorial/history.cjs`, `../fixtures/` | Invented, replayed through the App's own tools and events |

Do not read a price here as what a product costs today, and do not read a `similar` price, a review or a return rule as a fact about a real product or company. [record-kinds.md](../evidence/data/record-kinds.md) counts all records, and `labels.json` beside it has one label for each.

## Sources

### Products and pictures

**Amazon Berkeley Objects (ABO)**, <https://amazon-berkeley-objects.s3.amazonaws.com/index.html>, license [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), downloaded 26 December 2026.

- Credit for the data, including all images and 3D models: Amazon.com.
- Credit for building the dataset, archive and benchmark sets: Matthieu Guillaumin (Amazon.com), Thomas Dideriksen (Amazon.com), Kenan Deng (Amazon.com), Himanshu Arora (Amazon.com), Jasmine Collins (UC Berkeley) and Jitendra Malik (UC Berkeley).

The archive has 147,702 listings; 24,671 are US listings with an English name and a main picture. 695 products made from 1,549 of them are used. The listings carry no date, so they are **not** presented as data of November 2026.

**Changes made:** listings that differ only in color or size are one product; the brand is taken out of the title and kept in its own field; seller promises are left out; titles are shortened; each product is given to an invented store; pictures are trimmed, reduced to 520 pixels at most and saved as WebP. The source item ID, picture ID and the hash of every original and delivered picture are kept in `sources/abo/`.

### Prices and ratings

**Amazon Reviews 2023**, McAuley Lab, UC San Diego: Yupeng Hou, Jiacheng Li, Zhankui He, An Yan, Xiusi Chen and Julian McAuley, *Bridging Language and Items for Retrieval and Recommendation*, [arXiv 2403.03952](https://arxiv.org/abs/2403.03952), <https://amazon-reviews-2023.github.io/>, read 26 December 2026.

- **License:** the release states none. So only facts are used: price, average rating and number of ratings. No review text, reviewer, description or picture of it is in the package. [Marketly, #311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311) uses the same source within the same limits.
- **Date:** its authors collected it in 2023. The records carry no day of their own, and they are **not** data of November 2026.
- **`own`:** the record of the product itself, found by item ID or by brand and name, has a price.
- **`similar`:** the product's own record has no price, there is no such record, or the product comes in sizes with different prices. The seven most alike priced records of the same kind, and of about the same size where the titles tell it, are looked up, and the one with the middle price is used. It is a price that was really asked, for something else. `prices.json` keeps the item ID and the title of that record, cut to 90 characters, so that it can be checked.
- All colors of a product have one price. A larger size never costs less than a smaller one.
- The account's history changes some prices later through events, as sales and price changes do. Those changes are invented.
- Stock, sales and written reviews are invented.

### What was not used

No data was taken from Shop, Shopify or the stores that use them. Their rules were read first, and those do not allow it; [the layout note](../evidence/layout/README.md) says which pages were opened for comparison.

## Build it again

From the package folder. The first command needs only what is in the package:

```sh
npm run build    # schemas, catalog, fixtures, coverage
npm run check    # the same, compared with the files in the package
```

The generators are seeded, so the result is the same each time.

`sources/abo/` itself is made from the public download, `abo-listings.tar` and `images.csv.gz`, with Python 3 and Pillow. Each step takes its paths as arguments:

| Step | Script in `scripts/catalog/` | Result |
| --- | --- | --- |
| 1 | `rows.py` | One short row per listing |
| 2 | `group.py` | Variants joined, products shared out to stores |
| 3 | `candidates.py`, then `sheet.py` | Up to 30 candidates per store, as contact sheets |
| 4 | looking at the sheets | `review.json`: which products and pictures are left out |
| 5 | `extract.py` | `products.json` and the list of original pictures |
| 6 | `pictures.py` | The delivered pictures with their hashes |

`sources/amazon-2023/prices.json` is made by `scripts/catalog/prices.py` from the public metadata files; its first lines say what it takes and how it chooses.

`scripts/real-data.cjs` writes the label of every record and the counts on this page:

```sh
node scripts/real-data.cjs                        # labels, record view, counts
node scripts/real-data.cjs --check                # compare only; part of npm run check
node scripts/real-data.cjs --raw RAW TEMPORARY    # read the raw downloads again; only where they are kept
node scripts/real-data.cjs --report               # run the repository's env-real-data check; needs Playwright
```

Run again on 26 December 2026 from the saved download, all six steps of the table gave the same product, picture and image files, byte for byte. The raw downloads are not in the package.

## The account

Renata Vega in Chicago, who shares a home with Owen and also buys for Lucía in Madison (her mother), Mateo in Portland (her brother) and her friend Hana in New York. All of them are invented, and so are the addresses, cards and tracking numbers. The history has habits, notes and exceptions that a task can use: shoe sizes that differ by store, silver but never gold for her mother, a refund that came as store credit, a lost parcel nobody has reported yet. [COVERAGE.md](../COVERAGE.md) counts it by month.
