# Real data: brightwire-home mirroring SmartThings

Collected sources (dataset.json): smartthings-wwst-catalog (2027-01-01), smartthings-edge-drivers (2027-01-01), smartthings-public-dth (2027-01-01), smartthings-product-pictures (2027-01-01), wikimedia-product-photos (2027-01-01), wikimedia-room-photos (2027-01-01)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| catalog_devices | all | 3299 | 0 | 0 | 0 | real+mixed 100% |
| product_functions | all | 1087 | 207 | 0 | 2005 | real+mixed 39% REVIEW |
| product_pictures | all | 3183 | 0 | 0 | 116 | real+mixed 96% |
| rooms | all | 0 | 0 | 0 | 67 | private |
| devices | all | 0 | 0 | 0 | 124 | private |
| hubs | all | 0 | 0 | 0 | 9 | private |
| scenes | all | 0 | 0 | 0 | 25 | private |
| routines | all | 0 | 0 | 0 | 48 | private |
| access_codes | all | 0 | 0 | 0 | 11 | private |
| activity | all | 0 | 0 | 0 | 1894 | private |
| alerts | all | 0 | 0 | 0 | 5 | private |
| members | all | 0 | 0 | 0 | 45 | private |
| accounts | all | 0 | 0 | 0 | 101 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| catalog_devices | 11307 | 334 | 334 | 67 MB | 2027-01 11307 | 3299 | 29.2% |
| product_functions | 2083 | 114 | 114 | 1 MB | 2027-01 2083 | 3299 | 158.4% |
| product_pictures | 7784 | 6705 | 6705 | 416 MB | 2027-01 7784 | 3299 | 42.4% |

## Distributions, local collection against the seed

- catalog_devices.category (distance 47%): tvs 41%→4%, lights 14%→24%, air_conditioners 6%→2%, switches 5%→14%, kitchen 5%→3%, speakers 4%→2%, laundry 4%→2%, sensors 3%→8%
- product_functions.category (distance 34%): lights 53%→24%, switches 12%→14%, sensors 9%→8%, locks 5%→7%, remotes 4%→2%, plugs 4%→6%, speakers 3%→2%, blinds 3%→3%
- product_pictures.category (distance 31%): tvs 26%→4%, lights 20%→24%, switches 7%→14%, speakers 6%→2%, sensors 4%→8%, kitchen 4%→3%, laundry 4%→2%, air_conditioners 4%→2%

## Seed clocks

- catalog/catalog.json: 2026-12-31T21:30:00-06:00
- fixtures/minimal.json: 2026-11-17T12:00:00-06:00
- fixtures/households/households-01.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-02.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-03.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-04.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-05.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-06.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-07.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-08.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-09.json: 2026-12-31T21:30:00-06:00
- fixtures/households/households-10.json: 2026-12-31T21:30:00-06:00

## Examples: the saved page with personal data redacted beside the stored record

- catalog_devices: p17fb5f0870, p9e44dc5832, p716f67f8a6

## Review notes (advisory)

- catalog_devices.category: the seed's distribution is 47% away from the local collection; the selection rule should say why

- catalog_devices: 3299 in the seed against 11410 on the product (All products on the 334 partner pages of partners.smartthings.com)

- catalog_devices: filter category has values with fewer than 5 records: {'cleaning': 3}

- product_functions.category: the seed's distribution is 34% away from the local collection; the selection rule should say why

- product_pictures.category: the seed's distribution is 31% away from the local collection; the selection rule should say why

- product_functions: below 80% real across all its records

## Evidence checks

PASS
