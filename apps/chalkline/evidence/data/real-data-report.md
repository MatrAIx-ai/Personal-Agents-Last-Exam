# Real data: chalkline mirroring Movement Climbing + Fitness (Portland)

Collected sources (dataset.json): movement-portland-public (2026-12-17)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| plans | all | 0 | 4 | 0 | 0 | real+mixed 100% |
| classes | all | 0 | 10 | 0 | 0 | real+mixed 100% |
| walls | all | 0 | 6 | 0 | 0 | real+mixed 100% |
| routes | 2025-01 | 0 | 0 | 19 | 0 | real+mixed+filled 100% |
| routes | 2025-02 | 0 | 0 | 37 | 0 | real+mixed+filled 100% |
| routes | 2025-03 | 0 | 0 | 18 | 0 | real+mixed+filled 100% |
| routes | 2025-04 | 0 | 0 | 30 | 0 | real+mixed+filled 100% |
| routes | 2025-05 | 0 | 0 | 37 | 0 | real+mixed+filled 100% |
| routes | 2025-06 | 0 | 0 | 19 | 0 | real+mixed+filled 100% |
| routes | 2025-07 | 0 | 0 | 22 | 0 | real+mixed+filled 100% |
| routes | 2025-08 | 0 | 0 | 44 | 0 | real+mixed+filled 100% |
| routes | 2025-09 | 0 | 0 | 22 | 0 | real+mixed+filled 100% |
| routes | 2025-10 | 0 | 0 | 21 | 0 | real+mixed+filled 100% |
| routes | 2025-11 | 0 | 0 | 40 | 0 | real+mixed+filled 100% |
| routes | 2026-01 | 0 | 0 | 27 | 0 | real+mixed+filled 100% |
| routes | 2026-03 | 0 | 0 | 22 | 0 | real+mixed+filled 100% |
| routes | 2026-04 | 0 | 0 | 18 | 0 | real+mixed+filled 100% |
| routes | 2026-05 | 0 | 0 | 21 | 0 | real+mixed+filled 100% |
| routes | 2026-06 | 0 | 0 | 12 | 0 | real+mixed+filled 100% |
| routes | 2026-07 | 0 | 0 | 10 | 0 | real+mixed+filled 100% |
| routes | 2026-08 | 0 | 0 | 23 | 0 | real+mixed+filled 100% |
| routes | 2026-09 | 0 | 66 | 0 | 0 | real+mixed+filled 100% |
| routes | 2026-10 | 0 | 136 | 0 | 0 | real+mixed+filled 100% |
| routes | 2026-11 | 0 | 76 | 0 | 0 | real+mixed+filled 100% |
| competitions | 2025-02 | 0 | 0 | 3 | 0 | real+mixed+filled 100% |
| competitions | 2025-04 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2025-06 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2025-08 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2025-10 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2025-12 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2026-02 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2026-04 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2026-06 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2026-08 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2026-10 | 0 | 0 | 2 | 0 | real+mixed+filled 100% |
| competitions | 2026-11 | 0 | 2 | 0 | 0 | real+mixed+filled 100% |
| competitions | 2026-12 | 0 | 9 | 2 | 0 | real+mixed 82% |
| memberships | all | 0 | 0 | 0 | 900 | private |
| certifications | all | 0 | 0 | 0 | 700 | private |
| guest_passes | all | 0 | 0 | 0 | 900 | private |
| sends | all | 0 | 0 | 0 | 3000 | private |
| registrations | all | 0 | 0 | 0 | 0 | private |
| notifications | all | 0 | 0 | 0 | 0 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| plans | 4 | 2 | 2 | 1 MB | 2026-12 4 | 4 | 100.0% |
| classes | 10 | 1 | 1 | 1 MB | 2026-12 10 | 10 | 100.0% |
| walls | 6 | 1 | 1 | 1 MB | 2026-12 6 | 6 | 100.0% |
| routes | 278 | 1 | 1 | 1 MB | 2026-11 278 | 720 | 259.0% |
| competitions | 11 | 2 | 2 | 1 MB | 2026-11 2, 2026-12 9 | 36 | 327.3% |

## Distributions, local collection against the seed

- plans.kind (distance 0%): membership 50%→50%, pass 25%→25%, trial 25%→25%
- classes.category (distance 0%): Intermediate Classes 50%→50%, Intro Classes 30%→30%, Outdoor Classes 20%→20%
- routes.style (distance 5%): boulder 46%→48%, sport 29%→32%, top-rope 25%→20%

## Seed clocks

- dataset/seeds/gym-001.json: 2026-11-15T09:00:00-08:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- routes: route-275, route-135, route-197

## Review notes (advisory)

- plans: 4 in the seed against 4 on the product (Portland memberships and passes, 2026-12-17)

- plans: filter kind has values with fewer than 5 records: {'membership': 2, 'trial': 1, 'pass': 1}

- classes: 10 in the seed against 10 on the product (Portland climbing page class list, 2026-12-17)

- classes: filter category has values with fewer than 5 records: {'Intro Classes': 3, 'Outdoor Classes': 2}

- routes: 720 in the seed against 278 on the product (Portland climbing page, 2026-12-17)

- competitions in dataset/seeds/gym-001.json: seed clock is 32 days from the nearest collection (advisory limit 31 days). Review freshness for this scenario.

## Evidence checks

PASS
