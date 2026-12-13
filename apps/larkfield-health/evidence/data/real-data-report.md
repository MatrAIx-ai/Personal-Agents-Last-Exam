# Real data: larkfield-health mirroring the UnitedHealthcare member app

Collected sources (dataset.json): cms-exchange-puf (2026-12-12), insurer-benefit-summaries (2026-12-12), provider-registry (2026-12-12), insurer-drug-list (2026-12-12), insurer-prior-authorization-list (2026-12-12)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| plan_terms | 2025-01 | 2 | 0 | 0 | 0 | real+mixed+filled 100% |
| plan_terms | 2026-01 | 2 | 0 | 0 | 0 | real+mixed+filled 100% |
| plan_terms | 2027-01 | 2 | 0 | 0 | 0 | real+mixed 100% |
| provider | all | 0 | 12 | 0 | 0 | real+mixed 100% |
| drug_list | all | 2 | 0 | 0 | 0 | real+mixed 100% |
| service | all | 0 | 0 | 0 | 28 | real+mixed 0% REVIEW |
| pa_list | all | 2 | 2 | 0 | 2 | real+mixed 67% REVIEW |
| member | all | 0 | 0 | 0 | 6 | private |
| coverage | all | 0 | 0 | 0 | 18 | private |
| accumulator | all | 0 | 0 | 0 | 18 | private |
| claim | all | 0 | 0 | 0 | 162 | private |
| information_request | all | 0 | 0 | 0 | 50 | private |
| eob | all | 0 | 0 | 0 | 160 | private |
| prior_authorization | all | 0 | 0 | 0 | 16 | private |
| appeal | all | 0 | 0 | 0 | 8 | private |
| appeal_window | all | 0 | 0 | 0 | 15 | private |
| grant | all | 0 | 0 | 0 | 6 | private |
| notice | all | 0 | 0 | 0 | 537 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| plan_terms | 42 | 5 | 5 | 4 MB | 2025-01 13, 2026-01 13, 2027-01 16 | 6 | 14.3% |
| provider | 679 | 30 | 30 | 1 MB | 2026-12 679 | 12 | 1.8% |
| drug_list | 2045 | 1 | 1 | 2 MB | 2026-12 2045 | 2 | 0.1% |
| service | 203 | 3 | 3 | 36 MB | 2025-01 68, 2026-01 68, 2027-01 67 | 28 | 13.8% |
| pa_list | 55 | 1 | 1 | 1 MB | 2026-12 55 | 6 | 10.9% |

## Distributions, local collection against the seed

- provider.specialty (distance 36%): Family Medicine 29%→17%, Clinic/Center, Physical Therapy 16%→17%, General Acute Care Hospital 12%→33%, Orthopaedic Surgery 11%→17%, Radiology, Diagnostic Radiology 9%→17%, Internal Medicine 3%→0%, Clinic/Center, Urgent Care 2%→0%, Clinic/Center, Multi-Specialty 2%→0%
- drug_list.tier (distance 83%): 2 30%→0%, 1 26%→0%, 4 18%→0%, 3 17%→100%, 5 9%→0%

## Seed clocks

- evidence/data/seeds/fixture.json: 2026-11-18T12:00:00-05:00
- evidence/data/seeds/dataset.json: 2027-01-01T00:00:00-05:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- drug_list: drug-list-svc-semaglutide-1
- provider: pv-5
- plan_terms: plan-2027

## Review notes (advisory)

- provider.specialty: the seed's distribution is 36% away from the local collection; the selection rule should say why

- drug_list.tier: the seed's distribution is 83% away from the local collection; the selection rule should say why

- service: below 80% real across all its records

- pa_list: below 80% real across all its records

## Evidence checks

PASS
