# Real data: visitwise mirroring Zocdoc

Collected sources (dataset.json): zocdoc-pages (2026-12-18), cms-ndf-2026-12-04 (2026-12-18), cms-ndf-archives (2026-12-18), census-tiger-gazetteer-2026 (2026-12-18)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| providers | all | 0 | 25 | 0 | 0 | real+mixed 100% |
| practices | all | 0 | 15 | 0 | 0 | real+mixed 100% |
| locations | all | 18 | 0 | 0 | 0 | real+mixed 100% |
| carriers | all | 5 | 0 | 0 | 0 | real+mixed 100% |
| plans | all | 1 | 0 | 0 | 0 | real+mixed 100% |
| reviews | all | 0 | 50 | 0 | 0 | real+mixed 100% |
| templates | all | 0 | 0 | 0 | 38 | real+mixed 0% REVIEW |
| exceptions | all | 0 | 0 | 0 | 360 | private |
| patients | all | 0 | 0 | 0 | 4 | private |
| appointments | all | 0 | 0 | 0 | 29 | private |
| fees | all | 0 | 0 | 0 | 1 | private |
| notices | all | 0 | 0 | 0 | 60 | private |
| holds | all | 0 | 0 | 0 | 0 | private |
| slot_overrides | all | 0 | 0 | 0 | 0 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| providers | 40 | 3 | 3 | 7 MB | 2026-12 40 | 25 | 62.5% |
| practices | 15 | 3 | 3 | 914 MB | 2026-12 15 | 15 | 100.0% |
| locations | 18 | 2 | 2 | 5 MB | 2026-12 18 | 18 | 100.0% |
| carriers | 5 | 1 | 1 | 1 MB | 2026-12 5 | 5 | 100.0% |
| plans | 1 | 1 | 1 | 3 MB | 2026-12 1 | 1 | 100.0% |
| reviews | 50 | 1 | 1 | 1 MB | 2011-05 1, 2011-08 1, 2012-07 1, 2012-08 1, 2014-10 1, 2016-01 1, 2016-03 2, 2016-04 1, 2016-08 1, 2016-09 1, 2016-12 1, 2017-04 1, 2017-09 1, 2017-10 1, 2018-03 1, 2019-02 1, 2019-08 1, 2021-07 1, 2021-12 3, 2022-01 1, 2022-09 2, 2022-10 1, 2023-03 1, 2023-07 1, 2023-08 1, 2024-04 1, 2024-06 1, 2025-04 1, 2026-04 1, 2026-09 1, 2026-12 16 | 50 | 100.0% |
| templates | 213 | 3 | 3 | 7 MB | 2026-12 213 | 38 | 17.8% |

## Seed clocks

- seeds/seed-1.json: 2026-12-19T09:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- reviews: rev-z12637-044, rev-z12637-005
- plans: aetna-ppo

## Review notes (advisory)

- providers: 25 in the seed against 44 on the product (Zocdoc search, 2026-12-18: Pediatrician, Pediatric Consultation, near Los Angeles, CA 90034, Aetna - PPO ("44 In-network providers"; the directory page "pediatricians in Los Angeles, CA" says 315 verified pediatricians))

- providers: filter primary_specialty_id has values with fewer than 5 records: {'internists': 2, 'physician-assistants': 4, 'urgent-care': 1, 'nurse-practitioners': 2}

- providers: filter telehealth has values with fewer than 5 records: {'True': 3}

- templates: below 80% real across all its records

## Evidence checks

PASS

## Result, read by tools/real-data.cjs

check_real_data: PASS.
