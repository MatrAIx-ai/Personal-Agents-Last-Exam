# Real data: lintel mirroring Zillow Rentals

Collected sources (dataset.json): zillow-rentals-pages (2026-12-16), chicago-neighborhoods (2026-12-17), austin-planning-areas (2026-12-17), philadelphia-neighborhoods (2026-12-17), census-tiger-roads (2026-12-21), wikimedia-commons-photos (2026-12-21)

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

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 2009 | 54 | 54 | 427 MB | 2024-10 1, 2025-04 1, 2025-05 1, 2025-06 2, 2025-10 1, 2025-11 1, 2025-12 1, 2026-01 1, 2026-03 3, 2026-04 3, 2026-05 2, 2026-06 6, 2026-07 8, 2026-08 19, 2026-09 21, 2026-10 42, 2026-11 109, 2026-12 1787 | 2599 | 129.4% |

## Seed clocks

- fixtures/evaluation/listing-catalog.json: 2026-12-17T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- listings: lst-phl-0380, lst-chi-0251, lst-aus-0070

## Review notes (advisory)

- listings: 2599 in the seed against 14321 on the product (Philadelphia, PA rentals, the 'rentals available' count on results page 1)

- listings: filter neighborhood has values with fewer than 5 records: {'Barton Creek Mall': 4, 'East Congress': 3, 'Franklin Park': 4, 'Garrison Park': 1, 'Govalle': 3, 'Heritage Hills': 2, 'Mckinney': 4, 'Rmma': 3, 'South Brodie': 4, 'St. Edwards': 3, 'Wooten': 1, 'Central East Austin': 1, 'Galindo': 1, 'Harris Branch': 3, 'Lbj': 1, 'Old West Austin': 1, 'Parker Lane': 4, 'South Manchaca': 2, 'South River City': 1, 'West Austin Ng': 1, 'Westover Hills': 2, 'Windsor Road': 1, 'Avondale': 4, 'Bucktown': 4, 'Douglas': 4, 'Englewood': 3, 'Montclare': 3, 'North Center': 4, 'North Lawndale': 3, "O'Hare": 4, 'Printers Row': 3, 'United Center': 2, 'West Ridge': 3, 'Ashburn': 3, 'Auburn Gresham': 3, 'Beverly': 1, 'Bridgeport': 2, 'Calumet Heights': 1, 'Chicago Lawn': 1, 'Clearing': 2, 'Dunning': 3, 'East Village': 1, 'Garfield Ridge': 1, 'Hegewisch': 1, 'Hermosa': 1, 'Humboldt Park': 1, 'Irving Park': 3, 'Jefferson Park': 1, 'Morgan Park': 2, 'New City': 2, 'Norwood Park': 1, 'Oakland': 2, 'Portage Park': 1, 'Pullman': 1, 'Riverdale': 1, 'Roseland': 2, 'Sauganash,Forest Glen': 1, 'South Deering': 1, 'Washington Heights': 3, 'West Pullman': 4, 'Woodlawn': 1, 'Burholme': 2, 'Somerton': 1, 'Fox Chase': 2, 'Garden Court': 2, 'Germantown, Morton': 3, 'Blue Bell Hill': 1, 'Germantown, Westside': 4, 'Harrowgate': 2, 'Modena': 2, 'Morrell Park': 4, 'Navy Yard': 4, 'Parkwood Manor': 3, 'Paschall': 4, 'Roxborough Park': 4, 'Strawberry Mansion': 2, 'Tacony': 4, 'Upper Roxborough': 2, 'West Parkside': 1, 'Wissahickon Hills': 3, 'Wister': 4, 'Wynnefield': 4, 'Aston-Woodbridge': 1, 'Bella Vista': 1, 'Carroll Park': 1, 'Cedar Park': 3, 'Cedarbrook': 1, 'Elmwood': 1, 'Feltonville': 1, 'Fern Rock': 2, 'Frankford': 1, 'Franklinville': 1, 'Germantown, East': 2, 'Glenwood': 1, 'Graduate Hospital': 1, 'Grays Ferry': 2, 'Haddington': 2, 'Hunting Park': 1, 'Ogontz': 3, 'Olney': 2, 'Pennsport': 1, 'Point Breeze': 2, 'Southwest Schuylkill': 1, 'Stanton': 2, 'Summerdale': 1, 'West Passyunk': 2, 'West Powelton': 1, 'Winchester Park': 1, 'Wissinoming': 1}

- listings: filter bedrooms has values with fewer than 5 records: {'8': 3, '9': 2}

## Evidence checks

PASS
