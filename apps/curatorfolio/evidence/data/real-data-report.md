# Real data: curatorfolio mirroring The Metropolitan Museum of Art Open Access Collection API

Collected sources (dataset.json): met-open-access-api (2026-12-30), met-exhibitions-2025-2026 (2026-12-30), wikimedia-commons (2026-12-30)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| artworks | all | 60 | 0 | 0 | 0 | real+mixed 100% |
| galleries | all | 16 | 0 | 0 | 0 | real+mixed 100% |
| exhibitions | 2024-08 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2024-09 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2024-11 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2025-02 | 2 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2025-03 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2025-04 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2025-05 | 3 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2025-09 | 2 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2025-10 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2025-12 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2026-03 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2026-05 | 2 | 0 | 0 | 0 | real+mixed+filled 100% |
| exhibitions | 2026-10 | 2 | 0 | 0 | 0 | real+mixed+filled 100% |
| memberships | all | 0 | 0 | 0 | 2 | private |
| tickets | all | 0 | 0 | 0 | 24 | private |
| preview_reservations | all | 0 | 0 | 0 | 2 | private |
| itineraries | all | 0 | 0 | 0 | 3 | private |
| study_appointments | all | 0 | 0 | 0 | 2 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| artworks | 60 | 60 | 1 | 0 MB | - | 60 | 100.0% |
| galleries | 16 | 1 | 1 | 0 MB | - | 16 | 100.0% |
| exhibitions | 19 | 1 | 1 | 0 MB | 2024-08 1, 2024-09 1, 2024-11 1, 2025-02 2, 2025-03 1, 2025-04 1, 2025-05 3, 2025-09 2, 2025-10 1, 2025-12 1, 2026-03 1, 2026-05 2, 2026-10 2 | 19 | 100.0% |

## Distributions, local collection against the seed

- artworks.department (distance 0%): Drawings and Prints 17%→17%, European Paintings 17%→17%, Asian Art 12%→12%, Egyptian Art 12%→12%, Medieval Art 12%→12%, The American Wing 12%→12%, Greek and Roman Art 10%→10%, Arms and Armor 8%→8%
- exhibitions.venue (distance 0%): fifth_avenue 89%→89%, cloisters 11%→11%

## Seed clocks

- fixtures/full-window.json: 2026-11-08T10:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- galleries: gal-114, gal-608, gal-953

## Review notes (advisory)

- artworks: 60 in the seed against 200000 on the product (Met Open Access API isPublicDomain=true objects across 8 departments)

- artworks: filter department has values with fewer than 5 records: {'Robert Lehman Collection': 1}

- galleries: 16 in the seed against 250 on the product (Met Fifth Avenue and Cloisters numbered public galleries)

- galleries: filter venue has values with fewer than 5 records: {'cloisters': 1}

- exhibitions: 19 in the seed against 45 on the product (Published 2025 to 2026 Fifth Avenue and Cloisters exhibition schedules)

- exhibitions: filter venue has values with fewer than 5 records: {'cloisters': 2}

## Evidence checks

PASS
