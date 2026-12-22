# Real data: lintel mirroring Zillow Rentals

Collected sources (dataset.json): zillow-rentals-pages (2026-12-16), chicago-neighborhoods (2026-12-17), austin-planning-areas (2026-12-17), philadelphia-neighborhoods (2026-12-17), census-tiger-roads (2026-12-21), wikimedia-commons-photos (2026-12-21)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| listings | 2024-10 | 0 | 1 | 0 | 0 | real+mixed+filled 100% |
| listings | 2025-01 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-02 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-03 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-04 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-05 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-06 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-07 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-08 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-09 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-10 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-11 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-12 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-01 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-02 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-03 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-04 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-05 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-06 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-07 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-08 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-09 | 0 | 4 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-10 | 0 | 284 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-11 | 0 | 764 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-12 | 0 | 383 | 0 | 0 | real+mixed 100% |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 1619 | 45 | 45 | 335 MB | 2024-10 1, 2025-04 1, 2025-05 1, 2025-06 2, 2025-11 1, 2026-03 2, 2026-04 1, 2026-05 2, 2026-06 5, 2026-07 1, 2026-08 5, 2026-09 8, 2026-10 5, 2026-11 10, 2026-12 1574 | 2268 | 140.1% |

## Seed clocks

- fixtures/evaluation/listing-catalog.json: 2026-12-17T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- listings: lst-phl-0399, lst-aus-0428, lst-chi-0270

## Review notes (advisory)

- listings: 2268 in the seed against 14321 on the product (Philadelphia, PA rentals, the 'rentals available' count on results page 1)

- listings: filter neighborhood has values with fewer than 5 records: {'Barton Creek Mall': 4, 'East Congress': 3, 'East Oak Hill': 4, 'Franklin Park': 3, 'Garrison Park': 1, 'Govalle': 2, 'Hancock': 2, 'Heritage Hills': 2, 'Mckinney': 4, 'North University': 2, 'Onion Creek': 4, 'Rmma': 3, 'South Brodie': 3, 'St. Edwards': 3, 'Tech Ridge': 4, 'Wooten': 1, 'Avondale': 3, 'Bucktown': 4, 'Chatham': 3, 'Douglas': 3, 'Englewood': 3, 'Garfield Park': 2, 'Grand Boulevard': 2, 'Grand Crossing': 2, 'Montclare': 2, 'North Center': 4, 'North Lawndale': 2, "O'Hare": 4, 'Printers Row': 3, 'South Shore': 3, 'United Center': 2, 'Washington Park': 3, 'West Ridge': 3, 'Wicker Park': 4, 'Burholme': 2, 'Cobbs Creek': 4, 'Fox Chase': 2, 'Garden Court': 2, 'Germantown, Morton': 2, 'Germantown, Westside': 3, 'Harrowgate': 2, 'Modena': 2, 'Morrell Park': 4, 'Navy Yard': 4, 'Parkwood Manor': 3, 'Paschall': 3, 'Richmond': 4, 'Roxborough': 2, 'Roxborough Park': 4, 'Strawberry Mansion': 2, 'Tacony': 3, 'Upper Roxborough': 2, 'West Parkside': 1, 'Wissahickon Hills': 3, 'Wister': 4, 'Wynnefield': 4}

- listings: filter bedrooms has values with fewer than 5 records: {'5': 1}

## Evidence checks

PASS
