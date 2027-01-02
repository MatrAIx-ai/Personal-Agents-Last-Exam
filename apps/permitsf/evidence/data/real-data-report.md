# Real data: permitsf mirroring PermitSF on OpenGov plus historical DBI data

Collected sources (dataset.json): datasf (2026-12-30), datasf-scope-tags (2026-12-30), datasf-address-points (2026-12-30), datasf-streets (2026-12-30), datasf-legacy (2026-12-30), datasf-location-eas (2027-01-01), datasf-location-parcel (2027-01-01), datasf-location-tax (2027-01-01), photo-0 (2027-01-01), photo-1 (2027-01-01), photo-2 (2026-12-30), photo-3 (2027-01-01), photo-4 (2026-12-30), photo-5 (2026-12-30), datasf-shoreline (2027-01-01), naturalearth-land (2027-01-01)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| permit-records | 2025-01 | 1992 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-02 | 1985 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-03 | 2162 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-04 | 2261 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-05 | 2273 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-06 | 2226 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-07 | 2307 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-08 | 2274 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-09 | 2300 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-10 | 2497 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-11 | 1958 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2025-12 | 2482 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-01 | 2026 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-02 | 276 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-03 | 588 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-04 | 547 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-05 | 605 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-06 | 617 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-07 | 991 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-08 | 964 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-09 | 2944 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-10 | 4055 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-11 | 3199 | 0 | 0 | 0 | real+mixed+filled 100% |
| permit-records | 2026-12 | 3200 | 0 | 0 | 0 | real+mixed 100% |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| permit-records | 46729 | 2 | 2 | 27 MB | 2025-01 1992, 2025-02 1985, 2025-03 2162, 2025-04 2261, 2025-05 2273, 2025-06 2226, 2025-07 2307, 2025-08 2274, 2025-09 2300, 2025-10 2497, 2025-11 1958, 2025-12 2482, 2026-01 2026, 2026-02 276, 2026-03 588, 2026-04 547, 2026-05 605, 2026-06 617, 2026-07 991, 2026-08 964, 2026-09 2944, 2026-10 4055, 2026-11 3199, 2026-12 3200 | 46729 | 100.0% |

## Distributions, local collection against the seed

- permit-records.recordtype (distance 0%): otc alterations permit 56%→56%, Plumbing and mechanical permit 10%→10%, Electrical permit (standard) 10%→10%, Doors, siding, windows permit 5%→5%, Reroofing permit 5%→5%, Fire alarm permit 3%→3%, additions alterations or repairs 3%→3%, Fire sprinkler permit 2%→2%
- permit-records.status_detail (distance 0%): complete 42%→42%, Active - Issued 21%→21%, issued 15%→15%, Complete 13%→13%, Active - Not Issued 3%→3%, filed 3%→3%, Stopped 2%→2%, cancelled 1%→1%

## Seed clocks

- catalog/records.json: 2026-12-31T08:00:00-08:00
- catalog/legacy-records-01.json: 2026-12-31T08:00:00-08:00
- catalog/legacy-records-02.json: 2026-12-31T08:00:00-08:00
- catalog/legacy-records-03.json: 2026-12-31T08:00:00-08:00
- catalog/legacy-records-04.json: 2026-12-31T08:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- permit-records: 8548, 10386, 13885

## Review notes (advisory)

- permit-records: 46729 in the seed against 46729 on the product (Two complete selected-field official DataSF snapshots: PermitSF 17986 and legacy DBI 28743 historical address rows (26539 permits), not a count of the modern UI alone.)

- permit-records: filter status_detail has values with fewer than 5 records: {'unknown': 1, 'revoked': 1}

## Evidence checks

PASS
