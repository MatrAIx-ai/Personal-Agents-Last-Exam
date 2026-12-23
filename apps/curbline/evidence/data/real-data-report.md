# Real data: curbline mirroring Uber (riders.uber.com and m.uber.com, New York City)

Collected sources (dataset.json): tlc-hvfhv (2026-12-16), tlc-taxi-zones (2026-12-16), osm-new-york (2026-12-16), osm-new-jersey (2026-12-22), osm-land-polygons (2026-12-16), bts-ontime (2026-12-16), noaa-central-park (2026-12-16), wikipedia-airports (2026-12-16), commons-photos (2026-12-04)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| zones | all | 75 | 0 | 0 | 0 | real+mixed 100% |
| places | all | 84 | 42 | 0 | 0 | real+mixed 100% |
| travel | all | 0 | 1869 | 6 | 0 | real+mixed 100% |
| flights | 2025-02 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2025-04 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2025-06 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2025-07 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2025-09 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2025-10 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2025-11 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2025-12 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2026-01 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2026-03 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2026-04 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2026-05 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2026-08 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2026-09 | 1 | 0 | 0 | 0 | real+mixed+filled 100% |
| flights | 2026-11 | 0 | 0 | 1 | 0 | real+mixed+filled 100% |
| flights | 2026-12 | 0 | 0 | 1 | 0 | real+mixed 0% REVIEW |
| rate_cards | 2025-01 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| rate_cards | 2025-04 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| rate_cards | 2025-07 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| rate_cards | 2025-10 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| rate_cards | 2026-01 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| rate_cards | 2026-04 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| rate_cards | 2026-07 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| surcharges | 2025-01 | 15 | 0 | 0 | 0 | real+mixed+filled 100% |
| surcharges | 2025-02 | 3 | 0 | 0 | 0 | real+mixed+filled 100% |
| surcharges | 2026-03 | 3 | 0 | 0 | 0 | real+mixed+filled 100% |
| surcharges | 2026-08 | 3 | 0 | 0 | 0 | real+mixed+filled 100% |
| payment_methods | all | 0 | 0 | 0 | 5 | private |
| bookings | all | 0 | 0 | 0 | 246 | private |
| ledger | all | 0 | 0 | 0 | 442 | private |
| shares | all | 0 | 0 | 0 | 24 | private |
| support_cases | all | 0 | 0 | 0 | 6 | private |
| notifications | all | 0 | 0 | 0 | 56 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| zones | 265 | 1 | 2 | 1 MB | 2026-12 265 | 75 | 28.3% |
| places | 83253 | 1 | 1 | 501 MB | 2026-12 83253 | 126 | 0.2% |
| travel | 318481126 | 22 | 22 | 11099 MB | 2025-01 14504954, 2025-02 13700543, 2025-03 13964017, 2025-04 13807441, 2025-05 14392473, 2025-06 13526294, 2025-07 13523143, 2025-08 12989096, 2025-09 13539781, 2025-10 14976714, 2025-11 14457348, 2025-12 15545846, 2026-01 14763237, 2026-02 13765966, 2026-03 15605767, 2026-04 14942987, 2026-05 14941047, 2026-06 14821677, 2026-07 14911461, 2026-08 14516129, 2026-09 15103049, 2026-10 16182156 | 1875 | 0.0% |
| flights | 435762 | 22 | 22 | 659 MB | 2025-01 19234, 2025-02 17906, 2025-03 19953, 2025-04 19950, 2025-05 20348, 2025-06 20101, 2025-07 20951, 2025-08 20695, 2025-09 19954, 2025-10 20892, 2025-11 20200, 2025-12 20215, 2026-01 19120, 2026-02 17761, 2026-03 20058, 2026-04 19695, 2026-05 19911, 2026-06 19630, 2026-07 20354, 2026-08 20134, 2026-09 18961, 2026-10 19739 | 16 | 0.0% |
| rate_cards | 318481126 | 22 | 22 | 11099 MB | 2025-01 14504954, 2025-02 13700543, 2025-03 13964017, 2025-04 13807441, 2025-05 14392473, 2025-06 13526294, 2025-07 13523143, 2025-08 12989096, 2025-09 13539781, 2025-10 14976714, 2025-11 14457348, 2025-12 15545846, 2026-01 14763237, 2026-02 13765966, 2026-03 15605767, 2026-04 14942987, 2026-05 14941047, 2026-06 14821677, 2026-07 14911461, 2026-08 14516129, 2026-09 15103049, 2026-10 16182156 | 21 | 0.0% |
| surcharges | 318481126 | 22 | 22 | 11099 MB | 2025-01 14504954, 2025-02 13700543, 2025-03 13964017, 2025-04 13807441, 2025-05 14392473, 2025-06 13526294, 2025-07 13523143, 2025-08 12989096, 2025-09 13539781, 2025-10 14976714, 2025-11 14457348, 2025-12 15545846, 2026-01 14763237, 2026-02 13765966, 2026-03 15605767, 2026-04 14942987, 2026-05 14941047, 2026-06 14821677, 2026-07 14911461, 2026-08 14516129, 2026-09 15103049, 2026-10 16182156 | 24 | 0.0% |

## Seed clocks

- examples/packs/household/seed.json: 2026-12-03T19:00:00-05:00
- examples/packs/care/seed.json: 2026-12-03T19:00:00-05:00
- examples/packs/school/seed.json: 2026-12-03T19:00:00-05:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- travel: tr.z-east-village.z-east-harlem-south, tr.z-kew-gardens-hills.z-lenox-hill-east, tr.z-lincoln-square-east.z-brooklyn-navy-yard

## Review notes (advisory)

- flights: 1 month below 80% real (2026-12)

## Evidence checks

PASS
