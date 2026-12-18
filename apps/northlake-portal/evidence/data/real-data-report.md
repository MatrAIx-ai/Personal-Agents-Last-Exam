# Real data: northlake-portal mirroring MyChart (patient portal of one health system)

Collected sources (dataset.json): cms-doctors-and-clinicians (2026-12-14), cms-facility-affiliation (2026-12-14), nlm-rxnorm (2026-12-14), openfda-drug-labels (2026-12-14), cdc-cvx (2026-12-14), medlineplus-medical-tests (2026-12-14)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| providers | all | 0 | 150 | 0 | 34 | real+mixed 82% |
| clinics | all | 0 | 0 | 0 | 9 | private |
| slots | all | 0 | 0 | 0 | 13339 | private |
| appointments | all | 0 | 0 | 0 | 51 | private |
| waitlist | all | 0 | 0 | 0 | 3 | private |
| threads | all | 0 | 0 | 0 | 26 | private |
| claims | all | 0 | 0 | 0 | 80 | private |
| payments | all | 0 | 0 | 0 | 20 | private |
| statements | all | 0 | 0 | 0 | 30 | private |
| results | all | 0 | 0 | 0 | 30 | private |
| medications | all | 0 | 0 | 0 | 14 | private |
| immunizations | all | 0 | 0 | 0 | 11 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| providers | 741 | 1 | 1 | 902 MB | 2026-12 741 | 184 | 24.8% |

## Seed clocks

- fixtures/minimal.json: 2026-11-18T09:00:00-08:00
- fixtures/profiles/diabetes.json: 2026-11-18T09:00:00-08:00
- fixtures/profiles/fracture.json: 2026-11-18T09:00:00-08:00

## Examples: the saved original page (names masked) beside the stored record, one picture each

- providers: prov-pemberton-oyelowo, prov-novakova, prov-vanterpool

## Review notes (advisory)

- providers: 184 in the seed against 552 on the product (Physical Therapy (clinicians in the four towns around the hospital, CMS release of 2026-10-30))

- providers: filter specialty has values with fewer than 5 records: {'Endocrinology': 1, 'Diabetes Education': 1, 'Optometry': 1, 'Urgent Care': 1}

## Evidence checks

PASS
