# Real data: bayride mirroring MBTA Greater Boston Transit (mbta.com)

Collected sources (dataset.json): mbta-v3-api (2026-12-29), massdot-alerts-2025 (2026-12-29), massdot-alerts-2026 (2026-12-29), wikimedia-commons (2026-12-29)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| routes | all | 49 | 0 | 0 | 0 | real+mixed 100% |
| stops | all | 1341 | 0 | 0 | 0 | real+mixed 100% |
| schedules | all | 2385 | 0 | 0 | 0 | real+mixed 100% |
| alerts | 2025-01 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-02 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-03 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-04 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-05 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-06 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-07 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-08 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-09 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-10 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-11 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2025-12 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-01 | 8 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-02 | 12 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-03 | 14 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-04 | 9 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-05 | 11 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-06 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-07 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-08 | 2 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-09 | 4 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-10 | 11 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-11 | 3 | 0 | 0 | 0 | real+mixed+filled 100% |
| alerts | 2026-12 | 12 | 0 | 0 | 0 | real+mixed 100% |
| cards | all | 0 | 0 | 0 | 2 | private |
| passes | all | 0 | 0 | 0 | 23 | private |
| trips | all | 0 | 0 | 0 | 229 | private |
| tickets | all | 0 | 0 | 0 | 3 | private |
| subscriptions | all | 0 | 0 | 0 | 3 | private |
| claims | all | 0 | 0 | 0 | 1 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| routes | 49 | 1 | 1 | 0 MB | 2026-12 49 | 49 | 100.0% |
| stops | 1341 | 1 | 1 | 1 MB | 2027-01 1341 | 1341 | 100.0% |
| schedules | 2385 | 1 | 1 | 25 MB | 2027-01 2385 | 2385 | 100.0% |
| alerts | 97462 | 3 | 3 | 20 MB | 2025-01 4902, 2025-02 4749, 2025-03 4983, 2025-04 5777, 2025-05 6355, 2025-06 6034, 2025-07 5275, 2025-08 5261, 2025-09 5710, 2025-10 6924, 2025-11 5708, 2025-12 5267, 2026-01 6988, 2026-02 7145, 2026-03 5782, 2026-04 4959, 2026-05 5550, 2026-06 2, 2026-07 2, 2026-08 2, 2026-09 6, 2026-10 11, 2026-11 6, 2026-12 64 | 184 | 0.2% |

## Distributions, local collection against the seed

- alerts.severity (distance 66%): moderate 71%→17%, severe 27%→15%, info 2%→68%

## Seed clocks

- fixtures/full-window.json: 2026-11-18T08:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- schedules: s1659, s1048, s192

## Review notes (advisory)

- routes: 49 in the seed against 179 on the product (MBTA V3 API /routes)

- routes: filter mode has values with fewer than 5 records: {'subway': 3, 'express_bus': 3}

- stops: 1341 in the seed against 1341 on the product (MBTA GTFS / V3 API stops serving the 49 selected routes)

- alerts.severity: the seed's distribution is 66% away from the local collection; the selection rule should say why

- alerts: 184 in the seed against 97462 on the product (MassDOT Service Alerts 2025-2026 archives + MBTA V3 live alerts)

## Evidence checks

PASS
