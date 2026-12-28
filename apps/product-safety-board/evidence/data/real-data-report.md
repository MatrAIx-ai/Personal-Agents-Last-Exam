# Real data: product-safety-board mirroring the CPSC recall pages (cpsc.gov/Recalls) and the CPSC Recall Retrieval Web Service

Collected sources (dataset.json): cpsc-recalls-api-2026-12-14 (2026-12-14), cpsc-recalls-api-2026-12-27 (2026-12-27)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| recalls | 2025-01 | 25 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-02 | 43 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-03 | 32 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-04 | 34 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-05 | 37 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-06 | 38 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-07 | 43 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-08 | 24 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-09 | 20 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-10 | 51 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-11 | 40 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2025-12 | 33 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-01 | 50 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-02 | 62 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-03 | 29 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-04 | 75 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-05 | 41 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-06 | 44 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-07 | 55 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-08 | 53 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-09 | 50 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-10 | 43 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-11 | 35 | 0 | 0 | 0 | real+mixed+filled 100% |
| recalls | 2026-12 | 39 | 0 | 0 | 0 | real+mixed 100% |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| recalls | 996 | 24 | 24 | 4 MB | 2025-01 25, 2025-02 43, 2025-03 32, 2025-04 34, 2025-05 37, 2025-06 38, 2025-07 43, 2025-08 24, 2025-09 20, 2025-10 51, 2025-11 40, 2025-12 33, 2026-01 50, 2026-02 62, 2026-03 29, 2026-04 75, 2026-05 41, 2026-06 44, 2026-07 55, 2026-08 53, 2026-09 50, 2026-10 43, 2026-11 35, 2026-12 39 | 996 | 100.0% |

## Seed clocks

- dataset/recalls.json: 2026-12-28T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- recalls: 26-209, 26-319, 27-064

## Review notes (advisory)

- recalls: 996 in the seed against 996 on the product (Recall Retrieval Web Service, RecallDate 2025-01-01 to 2026-12-27 (one query per month))

## Evidence checks

FAIL

- leak scan: 1 mentions of saferproducts.gov (e.g. dataset/recalls.json:_provenance.source)
- leak scan: 3525 links outside example/test hosts (e.g. dataset/recalls.json:recalls[0].images[0].sourceUrl; dataset/recalls.json:recalls[0].images[1].sourceUrl; dataset/recalls.json:recalls[1].images[0].sourceUrl)
- leak scan: 3369 mentions of cpsc.gov (e.g. dataset/recalls.json:recalls[0].images[0].sourceUrl; dataset/recalls.json:recalls[0].images[1].sourceUrl; dataset/recalls.json:recalls[1].images[0].sourceUrl)
- leak scan: 8 phone numbers outside 555-01xx (e.g. dataset/recalls.json:recalls[245].images[3].caption; dataset/recalls.json:recalls[658].upcs[0]; dataset/recalls.json:recalls[855].images[0].caption)
- leak scan: 1 email addresses outside example/test domains (e.g. dataset/recalls.json:recalls[845].images[2].caption)
