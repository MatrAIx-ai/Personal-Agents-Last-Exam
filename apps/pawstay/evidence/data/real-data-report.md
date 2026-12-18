# Real data: pawstay mirroring Rover

Collected sources (dataset.json): none

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| providers | all | 0 | 0 | 0 | 6 | real+mixed 0% REVIEW |
| usage | 2027-01 | 0 | 0 | 0 | 6 | real+mixed 0% REVIEW |
| usage | 2027-02 | 0 | 0 | 0 | 6 | real+mixed 0% REVIEW |
| pets | all | 0 | 0 | 0 | 2 | private |
| care_revisions | all | 0 | 0 | 0 | 48 | private |
| requests | all | 0 | 0 | 0 | 2 | private |
| offers | all | 0 | 0 | 0 | 2 | private |
| bookings | all | 0 | 0 | 0 | 47 | private |
| care_responses | all | 0 | 0 | 0 | 0 | private |
| handovers | all | 0 | 0 | 0 | 0 | private |
| activity | all | 0 | 0 | 0 | 331 | private |
| charges | all | 0 | 0 | 0 | 47 | private |
| notices | all | 0 | 0 | 0 | 2 | private |

## Seed clocks

- fixtures/dataset.json: 2027-01-01T00:00:00Z

## Review notes (advisory)

- providers: 6 in the seed against 2441 on the product (Seattle overnight boarding, reviewer observation in PR #250 comment 7787302408)

- providers: filter area has values with fewer than 5 records: {'Willow Park': 1, 'Cedar Hill': 1, 'South Meadow': 1, 'Harbor Point': 1, 'Fern Hill': 1, 'Birch Grove': 1}

- providers: filter cancellation_days has values with fewer than 5 records: {'1': 2, '3': 2, '7': 1, '0': 1}

- providers: below 80% real across all its records

- usage: 2 months below 80% real (2027-01 to 2027-02)

## Evidence checks

FAIL

- providers: no collection date for its sources in dataset.json
- providers: no local collection statistics in the manifest
- usage: no collection date for its sources in dataset.json
- usage: no local collection statistics in the manifest
- the contributor's scan against their raw names is missing or not clean
