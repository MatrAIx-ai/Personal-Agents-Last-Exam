# Real data: visitwise mirroring Zocdoc

Collected sources (dataset.json): zocdoc-pages (2026-12-18), cms-ndf-2026-12-04 (2026-12-18), nppes-2026-12-14 (2026-12-31), cms-npd-practitioners-2026-12-10 (2026-12-31), cms-npd-2026-12-10 (2026-12-31), cms-ppef-2026-09-29 (2026-12-31), cms-affiliations-2026-12-04 (2026-12-31), cms-hospitals-2026-10-26 (2026-12-31), census-geocoder (2026-12-31), census-tiger-gazetteer-2026 (2026-12-31), ca-medi-cal-ffs-2026-12-28 (2026-12-31), ny-medicaid-2026-12-28 (2026-12-31), cms-exchange-puf (2026-12-31), insurer-community-first (2026-12-31), insurer-christus (2026-12-31), insurer-emi-health (2026-12-31), cms-ndf-archives (2026-12-18), figtree-font (?)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| providers | all | 0 | 6966 | 0 | 0 | real+mixed 100% |
| practices | all | 0 | 5139 | 0 | 0 | real+mixed 100% |
| locations | all | 6049 | 13 | 0 | 0 | real+mixed 100% |
| carriers | all | 32 | 0 | 0 | 1 | real+mixed 97% |
| plans | all | 8 | 55 | 0 | 5 | real+mixed 93% |
| reviews | all | 0 | 50 | 0 | 0 | real+mixed 100% |
| templates | all | 0 | 0 | 0 | 10646 | real+mixed 0% REVIEW |
| exceptions | all | 0 | 0 | 0 | 19958 | private |
| accounts | all | 0 | 0 | 0 | 101 | private |
| patients | all | 0 | 0 | 0 | 206 | private |
| appointments | all | 0 | 0 | 0 | 2875 | private |
| fees | all | 0 | 0 | 0 | 89 | private |
| saved | all | 0 | 0 | 0 | 208 | private |
| own_reviews | all | 0 | 0 | 0 | 264 | private |
| notices | all | 0 | 0 | 0 | 8067 | private |
| password_resets | all | 0 | 0 | 0 | 1 | private |
| provider_changes | all | 0 | 0 | 0 | 2 | private |
| slot_overrides | all | 0 | 0 | 0 | 2 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| providers | 482684 | 5 | 5 | 2054 MB | 2026-12 482684 | 6966 | 1.4% |
| practices | 339729 | 4 | 4 | 2051 MB | 2026-12 339729 | 5139 | 1.5% |
| locations | 93980 | 4 | 4 | 2051 MB | 2026-12 93980 | 6062 | 6.5% |
| carriers | 286 | 10 | 10 | 7 MB | 2026-12 286 | 33 | 11.5% |
| plans | 1187 | 13 | 13 | 1119 MB | 2026-12 1187 | 68 | 5.7% |
| reviews | 50 | 1 | 1 | 1 MB | 2011-05 1, 2011-08 1, 2012-07 1, 2012-08 1, 2014-10 1, 2016-01 1, 2016-03 2, 2016-04 1, 2016-08 1, 2016-09 1, 2016-12 1, 2017-04 1, 2017-09 1, 2017-10 1, 2018-03 1, 2019-02 1, 2019-08 1, 2021-07 1, 2021-12 3, 2022-01 1, 2022-09 2, 2022-10 1, 2023-03 1, 2023-07 1, 2023-08 1, 2024-04 1, 2024-06 1, 2025-04 1, 2026-04 1, 2026-09 1, 2026-12 16 | 50 | 100.0% |
| templates | 213 | 3 | 3 | 7 MB | 2026-12 213 | 10646 | 4998.1% |

## Distributions, local collection against the seed

- providers.metro_id (distance 28%): nyc 33%→10%, la 14%→11%, chicago 11%→10%, houston 9%→10%, san-diego 7%→10%, philadelphia 7%→10%, dallas 6%→10%, phoenix 5%→10%
- providers.source (distance 19%): nppes 64%→45%, cms 36%→55%, zocdoc 0%→0%
- providers.primary_specialty_id (distance 44%): therapist-counselors 17%→3%, nurse-practitioners 10%→3%, physician-assistants 6%→2%, physical-therapists 6%→3%, internists 5%→3%, speech-language-pathologists 4%→1%, dentists 4%→3%, psychologists 4%→3%
- providers.gender (distance 13%): female 63%→50%, male 37%→48%, None 0%→2%
- providers.telehealth (distance 7%): False 90%→84%, True 10%→16%

## Seed clocks

- evidence/data/dataset-export.json: 2026-12-19T09:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- providers: prv-1588463137, prv-1225535792
- practices: prac-phoenix-1850724386

## Review notes (advisory)

- providers.primary_specialty_id: the seed's distribution is 44% away from the local collection; the selection rule should say why

- providers: 6966 in the seed against 44 on the product (Zocdoc's search page saved on 2026-12-18: pediatricians near Los Angeles, CA 90034 for a pediatric consultation with Aetna PPO, "44 In-network providers". The number of the App on the left is its whole catalog, ten cities)

- providers: filter primary_specialty_id has values with fewer than 5 records: {'ct-scan-facilities': 1, 'ultrasound-facilities': 2, 'pediatric-immediate-care-clinics': 2}

- templates: below 80% real across all its records

## Evidence checks

FAIL

- providers: 2 drawn examples lack their side-by-side picture in evidence/data/examples/ (e.g. prv-1588463137, prv-1225535792)
- practices: 1 drawn examples lack their side-by-side picture in evidence/data/examples/ (e.g. prac-phoenix-1850724386)
