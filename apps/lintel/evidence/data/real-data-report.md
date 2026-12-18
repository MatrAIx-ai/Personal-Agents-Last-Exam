# Real data: lintel mirroring Zillow Rentals

Collected sources (dataset.json): zillow-rentals-pages (2026-12-16), chicago-neighborhoods (2026-12-17), austin-planning-areas (2026-12-17), philadelphia-neighborhoods (2026-12-17)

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
| listings | 2026-10 | 0 | 197 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-11 | 0 | 583 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-12 | 0 | 267 | 0 | 0 | real+mixed 100% |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 1202 | 45 | 45 | 335 MB | 2024-10 1, 2025-04 1, 2025-05 1, 2025-06 2, 2025-11 1, 2026-03 2, 2026-04 1, 2026-05 2, 2026-06 5, 2026-07 1, 2026-08 5, 2026-09 8, 2026-10 5, 2026-11 10, 2026-12 1157 | 1884 | 156.7% |

## Seed clocks

- fixtures/evaluation/listing-catalog.json: 2026-12-17T09:00:00-05:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- listings: lst-aus-0124, lst-aus-0277, lst-phl-0142

## Review notes (advisory)

- listings: 1884 in the seed against 14321 on the product (Philadelphia, PA rentals, the 'rentals available' count on results page 1)

- listings: filter neighborhood has values with fewer than 5 records: {'Barton Creek Mall': 4, 'Chestnut': 1, 'Decker Lake': 4, 'Dittmar--Slaughter': 2, 'East Cesar Chavez': 3, 'East Congress': 1, 'Franklin Park': 3, 'Garrison Park': 1, 'Govalle': 2, 'Hancock': 2, 'North Loop': 2, 'North University': 2, 'Northwest Hills': 4, 'Onion Creek': 2, 'Rmma': 2, 'South Brodie': 3, 'South Lamar': 3, 'Spicewood': 3, 'St. Edwards': 4, 'University Hills': 1, 'Wooten': 1, 'Zilker': 3, 'Avondale': 1, 'Douglas': 3, 'Englewood': 2, 'Garfield Park': 3, 'Grand Boulevard': 2, 'Grand Crossing': 1, 'Greektown': 4, "O'Hare": 2, 'Printers Row': 4, 'South Shore': 4, 'United Center': 3, 'Washington Park': 3, 'West Ridge': 4, 'Brewerytown': 4, 'Cobbs Creek': 1, 'East Poplar': 1, 'Eastwick': 4, 'Fox Chase': 1, 'Garden Court': 2, 'Germantown, Morton': 2, 'Germantown, Penn Knox': 2, 'Germantown, Westside': 2, 'Harrowgate': 3, 'Kingsessing': 3, 'Lower Moyamensing': 2, 'Manayunk': 4, 'Modena': 3, 'Morrell Park': 2, 'Mount Airy, East': 1, 'Parkwood Manor': 2, 'Paschall': 2, 'Richmond': 2, 'Roxborough Park': 3, 'Society Hill': 4, 'Strawberry Mansion': 2, 'Torresdale': 3, 'Upper Roxborough': 2, 'West Parkside': 3, 'Wissahickon Hills': 3}

- listings: filter bedrooms has values with fewer than 5 records: {'5': 3}

## Evidence checks

PASS
