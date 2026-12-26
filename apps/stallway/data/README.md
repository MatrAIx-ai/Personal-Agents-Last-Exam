# Data

## What is real and what is not

| Part | Where | Origin |
| --- | --- | --- |
| Product title, color, size, material, measurements, description | `sources/abo/products.json`, used in `catalog/products.json` | **Real**, shortened |
| Pictures | `sources/abo/pictures.json`, files in `../gui/public/pics/` | **Real**, trimmed and made smaller |
| Sales tax, holidays, postal times of 2026 | `sources/public-facts-2026.json` | **Real**, read on 26 December 2026 |
| Stores and their terms | `editorial/stores.cjs` | Invented, written one by one |
| Prices and stock | `catalog/products.json` | Invented: the source has none |
| Reviews | `catalog/reviews.json` | Invented: the source has none |
| People, orders, parcels, returns, credit, notices | `editorial/history.cjs`, `../fixtures/` | Invented, replayed through the App's own tools and events |

The invented texts were written with an AI assistant (Claude), which also looked through the candidate pictures. A person has not read or looked at all of it yet.

Do not read a price, a rating or a return rule here as a fact about a real product or company.

## Source

**Amazon Berkeley Objects (ABO)**, <https://amazon-berkeley-objects.s3.amazonaws.com/index.html>, license [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), downloaded 26 December 2026.

- Credit for the data, including all images and 3D models: Amazon.com.
- Credit for building the dataset, archive and benchmark sets: Matthieu Guillaumin (Amazon.com), Thomas Dideriksen (Amazon.com), Kenan Deng (Amazon.com), Himanshu Arora (Amazon.com), Jasmine Collins (UC Berkeley) and Jitendra Malik (UC Berkeley).

The archive has 147,702 listings; 24,671 are US listings with an English name and a main picture. 695 products made from 1,549 of them are used. The listings carry no date, so they are **not** presented as data of November 2026.

**Changes made:** listings that differ only in color or size are one product; brand names and seller promises are taken out; titles are shortened; each product is given to an invented store; pictures are trimmed, reduced to 520 pixels at most and saved as WebP. The source item ID, picture ID and the hash of every original and delivered picture are kept in `sources/abo/`.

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

Run again on 26 December 2026 from the saved download, all six steps gave the same product, picture and image files, byte for byte. The raw download is not in the package.

## The account

Renata Vega in Chicago, who shares a home with Owen and also buys for Lucía in Madison (her mother), Mateo in Portland (her brother) and her friend Hana in New York. All of them are invented, and so are the addresses, cards and tracking numbers. The history has habits, notes and exceptions that a task can use: shoe sizes that differ by store, silver but never gold for her mother, a refund that came as store credit, a lost parcel nobody has reported yet. [COVERAGE.md](../COVERAGE.md) counts it by month.
