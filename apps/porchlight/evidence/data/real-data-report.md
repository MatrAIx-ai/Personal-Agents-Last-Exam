# Real data: porchlight mirroring ShiftCare Family Portal (the reference product, replacing AxisCare after the reviewer's item 1 of 2026-12-16)

Collected sources (dataset.json): none

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| visits | all | 0 | 0 | 0 | 1677 | private |
| change requests | all | 0 | 0 | 0 | 61 | private |
| substitute offers | all | 0 | 0 | 0 | 47 | private |
| time records | all | 0 | 0 | 0 | 1559 | private |
| disputes | all | 0 | 0 | 0 | 21 | private |
| notices | all | 0 | 0 | 0 | 199 | private |
| authorization periods | all | 0 | 0 | 0 | 15 | private |
| caregivers | all | 0 | 0 | 0 | 25 | private |

## Seed clocks

- datasets/evaluation/okafor/seed.json: 2026-12-28T08:00:00-06:00
- datasets/evaluation/brandt/seed.json: 2026-12-28T08:00:00-06:00
- datasets/evaluation/quintero/seed.json: 2026-12-28T08:00:00-06:00

## Evidence checks

FAIL

- leak scan: 5 phone numbers outside 555-01xx (e.g. datasets/evaluation/brandt/seed.json:notices[10].id; datasets/evaluation/brandt/seed.json:notices[17].id; datasets/evaluation/quintero/seed.json:notices[8].id)
