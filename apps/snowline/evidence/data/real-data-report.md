# Real data: snowline mirroring Epic Pass

Collected sources (dataset.json): public-pass-prices (2026-12-14), public-lesson-prices (2026-12-14), public-rental-prices (2026-12-14), public-lift-status (2026-12-14), public-snow-report (2026-12-14)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| pass_products | 2026-12 | 0 | 20 | 0 | 0 | real+mixed 100% |
| lesson_offerings | 2026-12 | 0 | 8 | 0 | 0 | real+mixed 100% |
| rental_offerings | 2026-12 | 0 | 12 | 0 | 0 | real+mixed 100% |
| lifts | 2026-12 | 0 | 12 | 0 | 0 | real+mixed 100% |
| trails | 2026-12 | 0 | 30 | 0 | 0 | real+mixed 100% |
| snow_reports | 2025-11 | 0 | 0 | 3 | 0 | real+mixed+filled 100% |
| snow_reports | 2025-12 | 0 | 0 | 4 | 0 | real+mixed+filled 100% |
| snow_reports | 2026-01 | 0 | 0 | 5 | 0 | real+mixed+filled 100% |
| snow_reports | 2026-02 | 0 | 0 | 4 | 0 | real+mixed+filled 100% |
| snow_reports | 2026-03 | 0 | 0 | 4 | 0 | real+mixed+filled 100% |
| snow_reports | 2026-04 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| snow_reports | 2026-11 | 0 | 0 | 3 | 0 | real+mixed+filled 100% |
| snow_reports | 2026-12 | 2 | 0 | 0 | 0 | real+mixed 100% |
| guests | all | 0 | 0 | 0 | 40 | private |
| passes | all | 0 | 0 | 0 | 80 | private |
| lessons | all | 0 | 0 | 0 | 120 | private |
| rentals | all | 0 | 0 | 0 | 90 | private |
| warnings | all | 0 | 0 | 0 | 1 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| pass_products | 20 | 1 | 1 | 0 MB | 2026-12 20 | 20 | 100.0% |
| lesson_offerings | 8 | 1 | 1 | 0 MB | 2026-12 8 | 8 | 100.0% |
| rental_offerings | 12 | 1 | 1 | 0 MB | 2026-12 12 | 12 | 100.0% |
| lifts | 12 | 1 | 1 | 0 MB | 2026-12 12 | 12 | 100.0% |
| trails | 30 | 1 | 1 | 0 MB | 2026-12 30 | 30 | 100.0% |
| snow_reports | 2 | 1 | 1 | 0 MB | 2026-12 2 | 27 | 1350.0% |

## Seed clocks

- dataset/seeds/resort-001.json: 2026-11-15T09:00:00-08:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- snow_reports: snow-026
- trails: trail-001
- pass_products: product-016

## Review notes (advisory)

- pass_products: 20 in the seed against 20 on the product (published season/day pass products carried, Dec 2026)

- pass_products: filter age_band has values with fewer than 5 records: {'young_adult': 2}

- lesson_offerings: 8 in the seed against 8 on the product (published lesson offerings carried, Dec 2026)

- lesson_offerings: filter kind has values with fewer than 5 records: {'private': 3}

- rental_offerings: 12 in the seed against 12 on the product (published rental tiers carried, Dec 2026)

- rental_offerings: filter equipment has values with fewer than 5 records: {'snowboard': 3, 'helmet': 1}

- rental_offerings: filter tier has values with fewer than 5 records: {'sport': 2, 'performance': 2, 'demo': 2, 'junior': 1, 'junior_demo': 1, 'demo_only': 1, 'performance_only': 1, 'sport_only': 1, 'standard': 1}

## Evidence checks

PASS
