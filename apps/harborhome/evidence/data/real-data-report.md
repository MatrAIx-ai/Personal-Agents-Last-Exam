# Real data: harborhome mirroring AppFolio resident portal / FolioSpace

Collected sources (dataset.json): appfolio-listings (2026-12-14), vendor-trades (2026-12-14)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| properties | all | 0 | 8 | 0 | 0 | real+mixed 100% |
| units | all | 0 | 48 | 0 | 0 | real+mixed 100% |
| vendors | all | 0 | 0 | 0 | 64 | private |
| requests | all | 0 | 0 | 0 | 224 | private |
| visits | all | 0 | 0 | 0 | 261 | private |
| credits | all | 0 | 0 | 0 | 24 | private |
| notifications | all | 0 | 0 | 0 | 14 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| properties | 12 | 11 | 11 | 0 MB | 2026-12 12 | 8 | 66.7% |
| units | 64 | 12 | 12 | 0 MB | 2026-12 64 | 48 | 75.0% |

## Distributions, local collection against the seed

- properties.city (distance 17%): Seattle 58%→50%, Chattanooga 8%→12%, Houston 8%→0%, Lacey 8%→12%, Minneapolis 8%→12%, Olympia 8%→12%
- units.bedrooms (distance 7%): 2 52%→56%, 3 20%→19%, 1 17%→19%, 4 8%→2%, 0 3%→4%

## Seed clocks

- dataset/seeds/harbor-court.json: 2026-11-15T09:00:00-08:00
- dataset/seeds/cedar-row.json: 2026-11-15T09:00:00-08:00
- dataset/seeds/maple-yard.json: 2026-11-15T09:00:00-08:00
- dataset/seeds/riverbend.json: 2026-11-15T09:00:00-08:00
- dataset/seeds/juniper-house.json: 2026-11-15T09:00:00-08:00
- dataset/seeds/stonebridge.json: 2026-11-15T09:00:00-08:00
- dataset/seeds/alder-lane.json: 2026-11-15T09:00:00-08:00
- dataset/seeds/willow-creek.json: 2026-11-15T09:00:00-08:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- units: maple-yard-unit-4, willow-creek-unit-1
- properties: alder-lane-property

## Review notes (advisory)

- properties: 8 in the seed against 13 on the product (AppFolio-hosted property/manager listing pages read 2026-12-14 (13 pages))

- properties: filter city has values with fewer than 5 records: {'Seattle': 4, 'Lacey': 1, 'Minneapolis': 1, 'Chattanooga': 1, 'Olympia': 1}

- properties: filter state has values with fewer than 5 records: {'MN': 1, 'TN': 1}

- units: 48 in the seed against 64 on the product (Unit listings transcribed from the 13 AppFolio-hosted pages read 2026-12-14)

- units: filter bedrooms has values with fewer than 5 records: {'4': 1, '0': 2}

## Evidence checks

PASS
