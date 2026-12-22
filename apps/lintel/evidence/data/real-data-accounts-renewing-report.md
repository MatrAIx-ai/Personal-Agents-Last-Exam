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
| tours | all | 0 | 0 | 0 | 21 | private |
| applications | all | 0 | 0 | 0 | 15 | private |
| ledger | all | 0 | 0 | 0 | 6 | private |
| leases | all | 0 | 0 | 0 | 6 | private |
| lease_templates | all | 0 | 0 | 0 | 3 | private |
| renewals | all | 0 | 0 | 0 | 3 | private |
| terms_requests | all | 0 | 0 | 0 | 0 | private |
| offers | all | 0 | 0 | 0 | 3 | private |
| notices | all | 0 | 0 | 0 | 0 | private |
| saved_searches | all | 0 | 0 | 0 | 3 | private |
| notifications | all | 0 | 0 | 0 | 54 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 1619 | 45 | 45 | 335 MB | 2024-10 1, 2025-04 1, 2025-05 1, 2025-06 2, 2025-11 1, 2026-03 2, 2026-04 1, 2026-05 2, 2026-06 5, 2026-07 1, 2026-08 5, 2026-09 8, 2026-10 5, 2026-11 10, 2026-12 1574 | 2268 | 140.1% |

## Seed clocks

- fixtures/evaluation/chi-renewing.json: 2026-12-17T09:00:00-05:00
- fixtures/evaluation/aus-renewing.json: 2026-12-17T09:00:00-05:00
- fixtures/evaluation/phl-renewing.json: 2026-12-17T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- listings: lst-phl-0399, lst-aus-0428, lst-chi-0270

## Review notes (advisory)

- listings: 2268 in the seed against 14321 on the product (Philadelphia, PA rentals, the 'rentals available' count on results page 1)

- listings: filter neighborhood has values with fewer than 5 records: {'Washington Park': 3, 'Wicker Park': 4, "O'Hare": 4, 'Bucktown': 4, 'Avondale': 3, 'Grand Crossing': 2, 'Englewood': 3, 'Printers Row': 3, 'West Ridge': 3, 'Grand Boulevard': 2, 'South Shore': 3, 'Chatham': 3, 'United Center': 2, 'North Center': 4, 'Douglas': 3, 'Montclare': 2, 'Garfield Park': 2, 'North Lawndale': 2, 'Barton Creek Mall': 4, 'East Oak Hill': 4, 'Onion Creek': 4, 'St. Edwards': 3, 'Mckinney': 4, 'North University': 2, 'South Brodie': 3, 'Rmma': 3, 'Tech Ridge': 4, 'Franklin Park': 3, 'Heritage Hills': 2, 'Hancock': 2, 'East Congress': 3, 'Govalle': 2, 'Garrison Park': 1, 'Wooten': 1, 'Fox Chase': 2, 'Cobbs Creek': 4, 'Strawberry Mansion': 2, 'Richmond': 4, 'Wissahickon Hills': 3, 'Paschall': 3, 'Roxborough Park': 4, 'Tacony': 3, 'Germantown, Westside': 3, 'Wister': 4, 'Harrowgate': 2, 'Parkwood Manor': 3, 'Morrell Park': 4, 'Modena': 2, 'Wynnefield': 4, 'Navy Yard': 4, 'West Parkside': 1, 'Roxborough': 2, 'Upper Roxborough': 2, 'Germantown, Morton': 2, 'Burholme': 2, 'Garden Court': 2}

- listings: filter bedrooms has values with fewer than 5 records: {'5': 1}

## Evidence checks

PASS
