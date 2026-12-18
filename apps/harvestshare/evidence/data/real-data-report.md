# Real data: harvestshare mirroring Harvie (public CSA / farm-share storefront)

Collected sources (dataset.json): public-catalogue-2026-12-14 (2026-12-14), public-taxonomy-share-2026-12-14 (2026-12-14), licensed-pictures-openverse (2026-12-14)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| categories | 2026-11 | 150 | 0 | 0 | 0 | real+mixed+filled 100% |
| products | 2026-11 | 0 | 110 | 0 | 0 | real+mixed+filled 100% |
| share_options | 2026-11 | 0 | 8 | 0 | 0 | real+mixed+filled 100% |
| pickup_sites | all | 0 | 0 | 0 | 8 | real+mixed 0% REVIEW |
| households | all | 0 | 0 | 0 | 400 | private |
| shares | all | 0 | 0 | 0 | 500 | private |
| boxes | all | 0 | 0 | 0 | 6000 | private |
| addon_orders | all | 0 | 0 | 0 | 1800 | private |
| credits | all | 0 | 0 | 0 | 600 | private |
| notifications | all | 0 | 0 | 0 | 0 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| categories | 150 | 1 | 1 | 2 MB | 2026-12 150 | 150 | 100.0% |
| products | 110 | 1 | 1 | 0 MB | 2026-12 110 | 110 | 100.0% |
| share_options | 8 | 1 | 1 | 0 MB | 2026-12 8 | 8 | 100.0% |
| pickup_sites | 8 | 1 | 1 | 0 MB | 2026-12 8 | 8 | 100.0% |

## Seed clocks

- dataset/seeds/farm-001.json: 2026-11-15T09:00:00-08:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- categories: cat-cheese
- products: p56, p65

## Review notes (advisory)

- categories: 150 in the seed against 150 on the product (public shop taxonomy, 2026-12-14)

- products: 110 in the seed against 1500 on the product (storefront claim: 1,500+ grocery products (about page, 2026-12-14); signup page: 400+ local products)

- products: filter category_id has values with fewer than 5 records: {'cat-herbs-aromatics': 4, 'cat-eggs': 1, 'cat-yogurt': 3, 'cat-butter': 2, 'cat-cheese': 2, 'cat-chicken': 2, 'cat-beef': 1, 'cat-deli-charcuterie': 1, 'cat-bread': 3, 'cat-pantry': 1, 'cat-pickled-fermented': 2, 'cat-condiments-sauces': 1, 'cat-canned-jarred': 1, 'cat-produce': 2}

- pickup_sites: below 80% real across all its records

## Evidence checks

PASS
