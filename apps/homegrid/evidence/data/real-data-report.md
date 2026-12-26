# Real data: homegrid mirroring pge.com residential account and Outage Center (rates from the utility's tariff sheets and a water district's schedule)

Collected sources (dataset.json): electric-tariff-sheets (2026-12-17), water-rate-schedules (2026-12-17), psps-tables (2026-12-17), eaglei-2025 (2026-12-17), outage-map-feed (2026-12-17), boil-water-releases (2026-12-17)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| rates | 2024-07 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| rates | 2025-01 | 12 | 0 | 0 | 0 | real+mixed+filled 100% |
| rates | 2025-03 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| rates | 2025-07 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| rates | 2025-09 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| rates | 2026-01 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| rates | 2026-03 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| rates | 2026-07 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| outages | all | 0 | 787 | 0 | 9 | real+mixed 99% |
| advisories | all | 0 | 74 | 0 | 4 | real+mixed 95% |
| bills | all | 0 | 0 | 0 | 89 | private |
| payments | all | 0 | 0 | 0 | 90 | private |
| services | all | 0 | 0 | 0 | 15 | private |
| orders | all | 0 | 0 | 0 | 18 | private |
| appointments | all | 0 | 0 | 0 | 4 | private |
| reports | all | 0 | 0 | 0 | 11 | private |
| arrangements | all | 0 | 0 | 0 | 1 | private |
| equipment | all | 0 | 0 | 0 | 5 | private |
| premises | all | 0 | 0 | 0 | 190 | private |
| notifications | all | 0 | 0 | 0 | 329 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| rates | 393 | 9 | 9 | 3 MB | 2024-07 42, 2025-01 102, 2025-03 45, 2025-07 28, 2025-09 45, 2026-01 45, 2026-03 57, 2026-07 29 | 40 | 10.2% |
| outages | 1937 | 21 | 21 | 1407 MB | 2025-01 106, 2025-02 97, 2025-03 109, 2025-04 72, 2025-05 119, 2025-06 233, 2025-07 122, 2025-08 130, 2025-09 135, 2025-10 130, 2025-11 106, 2025-12 139, 2026-05 31, 2026-06 22, 2026-07 16, 2026-09 33, 2026-10 213, 2026-12 124 | 796 | 41.1% |
| advisories | 97 | 7 | 7 | 0 MB | 2025-02 15, 2025-08 15, 2025-10 19, 2026-04 22, 2026-11 8, 2026-12 18 | 78 | 80.4% |

## Seed clocks

- fixtures/minimal.json: 2026-12-08T10:00:00-05:00
- examples/packs/move-remote-worker/seed.json: 2026-11-02T09:00:00-06:00
- examples/packs/boil-water-infant/seed.json: 2026-10-06T18:00:00-05:00
- examples/packs/tight-month/seed.json: 2026-12-09T09:00:00-06:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- outages: out-maple-2506-n4, out-maple-2510-n1, out-maple-2603-n2

## Evidence checks

PASS
