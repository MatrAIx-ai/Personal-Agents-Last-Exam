# Real data: recallwatch mirroring U.S. CPSC Recalls (cpsc.gov)

Collected sources (dataset.json): cpsc-official-api (2026-12-13)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| recalls | 2025-01 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-02 | 0 | 14 | 0 | 1 | real+mixed+filled 93% |
| recalls | 2025-03 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-04 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-05 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-06 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-07 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-08 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-09 | 0 | 14 | 0 | 1 | real+mixed+filled 93% |
| recalls | 2025-10 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-11 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-12 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-01 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-02 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-03 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-04 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-05 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-06 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-07 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-08 | 0 | 14 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-09 | 0 | 14 | 0 | 1 | real+mixed+filled 93% |
| recalls | 2026-10 | 0 | 14 | 0 | 1 | real+mixed+filled 93% |
| recalls | 2026-11 | 0 | 35 | 0 | 16 | real+mixed+filled 69% REVIEW |
| recalls | 2026-12 | 0 | 14 | 0 | 0 | real+mixed 100% |
| inventory | all | 0 | 0 | 0 | 76 | private |
| watchlists | all | 0 | 0 | 0 | 6 | private |
| claims | all | 0 | 0 | 0 | 32 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| recalls | 978 | 1 | 1 | 3 MB | 2025-01 25, 2025-02 43, 2025-03 32, 2025-04 34, 2025-05 37, 2025-06 38, 2025-07 43, 2025-08 24, 2025-09 20, 2025-10 51, 2025-11 40, 2025-12 33, 2026-01 50, 2026-02 62, 2026-03 29, 2026-04 75, 2026-05 41, 2026-06 44, 2026-07 55, 2026-08 53, 2026-09 50, 2026-10 43, 2026-11 35, 2026-12 21 | 377 | 38.5% |

## Seed clocks

- fixtures/full-window.json: 2026-11-18T12:00:00+00:00

## Examples: the saved page with personal data redacted beside the stored record

- recalls: CPSC-25473, CPSC-25472, CPSC-25433

## Review notes (advisory)

- recalls: 377 in the seed against 978 on the product (CPSC Recalls REST API RecallDateStart=2025-01-01 through 2026-12-13)

- recalls: filter category has values with fewer than 5 records: {'pet_food': 3}

- recalls: filter status has values with fewer than 5 records: {'expanded': 1, 'amended': 1, 'closed': 3}

- recalls: 1 month below 80% real (2026-11)

## Evidence checks

PASS
