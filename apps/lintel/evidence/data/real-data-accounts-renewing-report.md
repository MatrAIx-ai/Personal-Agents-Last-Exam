# Real data: lintel mirroring Zillow Rentals

Collected sources (dataset.json): zillow-rentals-pages (2026-12-16), chicago-neighborhoods (2026-12-17), austin-planning-areas (2026-12-17), philadelphia-neighborhoods (2026-12-17), new-york-nta (2026-12-31), los-angeles-neighborhoods (2026-12-31), houston-super-neighborhoods (2026-12-31), phoenix-villages (2026-12-31), san-antonio-subareas (2026-12-31), san-diego-community-plans (2026-12-31), dallas-neighborhoods (2026-12-31), san-jose-neighborhoods (2026-12-31), census-tiger-roads (2026-12-21), wikimedia-commons-photos (2026-12-21)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| listings | 2024-10 | 0 | 1 | 0 | 0 | real+mixed+filled 100% |
| listings | 2025-01 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-02 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-03 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-04 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-05 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-06 | 0 | 2 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-07 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-08 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-09 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-10 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-11 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2025-12 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-01 | 0 | 1 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-02 | 0 | 0 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-03 | 0 | 2 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-04 | 0 | 2 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-05 | 0 | 2 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-06 | 0 | 4 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-07 | 0 | 8 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-08 | 0 | 18 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-09 | 0 | 19 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-10 | 0 | 327 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-11 | 0 | 881 | 36 | 0 | real+mixed+filled 100% |
| listings | 2026-12 | 0 | 499 | 0 | 0 | real+mixed 100% |
| tours | all | 0 | 0 | 0 | 21 | private |
| applications | all | 0 | 0 | 0 | 15 | private |
| ledger | all | 0 | 0 | 0 | 6 | private |
| leases | all | 0 | 0 | 0 | 6 | private |
| lease_templates | all | 0 | 0 | 0 | 3 | private |
| renewals | all | 0 | 0 | 0 | 3 | private |
| offers | all | 0 | 0 | 0 | 3 | private |
| saved_searches | all | 0 | 0 | 0 | 6 | private |
| notifications | all | 0 | 0 | 0 | 60 | private |
| favorites | all | 0 | 0 | 0 | 21 | private |
| messages | all | 0 | 0 | 0 | 15 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 3809 | 78 | 78 | 660 MB | 2024-09 3, 2024-10 1, 2025-03 1, 2025-04 1, 2025-05 2, 2025-06 2, 2025-10 2, 2025-11 1, 2025-12 1, 2026-01 2, 2026-02 2, 2026-03 4, 2026-04 4, 2026-05 3, 2026-06 6, 2026-07 8, 2026-08 27, 2026-09 37, 2026-10 73, 2026-11 172, 2026-12 3457 | 2599 | 68.2% |

## Seed clocks

- fixtures/evaluation/chi-renewing.json: 2026-12-17T09:00:00-06:00
- fixtures/evaluation/aus-renewing.json: 2026-12-17T09:00:00-06:00
- fixtures/evaluation/phl-renewing.json: 2026-12-17T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- listings: lst-chi-0162, lst-phl-0222, lst-aus-0489

## Review notes (advisory)

- listings: 2599 in the seed against 183 on the product (San Jose, CA rentals, property type Houses, the count in the title of results page 1)

- listings: filter neighborhood has values with fewer than 5 records: {'Hegewisch': 1, "O'Hare": 4, 'Bucktown': 4, 'Avondale': 4, 'Humboldt Park': 1, 'Englewood': 3, 'Printers Row': 3, 'West Ridge': 3, 'West Pullman': 4, 'Roseland': 2, 'Portage Park': 1, 'Sauganash,Forest Glen': 1, 'Irving Park': 3, 'East Village': 1, 'North Lawndale': 3, 'Ashburn': 3, 'Jefferson Park': 1, 'United Center': 2, 'Clearing': 2, 'North Center': 4, 'Calumet Heights': 1, 'Douglas': 4, 'Montclare': 3, 'Bridgeport': 2, 'Dunning': 3, 'Auburn Gresham': 3, 'Pullman': 1, 'Riverdale': 1, 'Oakland': 2, 'Woodlawn': 1, 'Chicago Lawn': 1, 'Washington Heights': 3, 'South Deering': 1, 'Norwood Park': 1, 'Garfield Ridge': 1, 'New City': 2, 'Morgan Park': 2, 'Beverly': 1, 'Hermosa': 1, 'Barton Creek Mall': 4, 'St. Edwards': 3, 'Mckinney': 4, 'Old West Austin': 1, 'South Brodie': 4, 'Central East Austin': 1, 'Rmma': 3, 'Franklin Park': 4, 'Heritage Hills': 2, 'West Austin Ng': 1, 'South Manchaca': 2, 'Harris Branch': 3, 'Windsor Road': 1, 'Galindo': 1, 'East Congress': 3, 'Parker Lane': 4, 'Govalle': 3, 'Garrison Park': 1, 'Lbj': 1, 'Wooten': 1, 'Westover Hills': 2, 'South River City': 1, 'Blue Bell Hill': 1, 'Fox Chase': 2, 'Strawberry Mansion': 2, 'Wissahickon Hills': 3, 'Paschall': 4, 'Roxborough Park': 4, 'Tacony': 4, 'Germantown, Westside': 4, 'Cedarbrook': 1, 'Wister': 4, 'Graduate Hospital': 1, 'Stanton': 2, 'Fern Rock': 2, 'Harrowgate': 2, 'Southwest Schuylkill': 1, 'Parkwood Manor': 3, 'Point Breeze': 2, 'Morrell Park': 4, 'Grays Ferry': 2, 'Wissinoming': 1, 'Feltonville': 1, 'Somerton': 1, 'Ogontz': 3, 'Modena': 2, 'Wynnefield': 4, 'Navy Yard': 4, 'Haddington': 2, 'West Parkside': 1, 'Upper Roxborough': 2, 'Germantown, Morton': 3, 'Franklinville': 1, 'Elmwood': 1, 'Frankford': 1, 'Cedar Park': 3, 'Glenwood': 1, 'Burholme': 2, 'Aston-Woodbridge': 1, 'West Powelton': 1, 'Germantown, East': 2, 'West Passyunk': 2, 'Pennsport': 1, 'Bella Vista': 1, 'Summerdale': 1, 'Winchester Park': 1, 'Olney': 2, 'Carroll Park': 1, 'Garden Court': 2, 'Hunting Park': 1}

- listings: filter bedrooms has values with fewer than 5 records: {'9': 2, '8': 3}

## Evidence checks

PASS
