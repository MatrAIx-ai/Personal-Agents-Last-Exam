# Real data: morselog mirroring Cronometer

Collected sources (dataset.json): fdc-foundation-2026-10 (2026-12-18), fdc-sr-legacy-2018-04 (2026-12-18), dga (2026-12-18), nih-ods (2026-12-18)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| catalog_foods | all | 1500 | 0 | 0 | 0 | real+mixed 100% |
| profile | all | 0 | 0 | 0 | 1 | private |
| days | all | 0 | 0 | 0 | 146 | private |
| entries | all | 0 | 0 | 0 | 8675 | private |
| custom_foods | all | 0 | 0 | 0 | 40 | private |
| recipes | all | 0 | 0 | 0 | 25 | private |
| target_versions | all | 0 | 0 | 0 | 9 | private |
| biometrics | all | 0 | 0 | 0 | 555 | private |
| catalog_corrections | all | 0 | 0 | 0 | 0 | private |
| exercise | all | 0 | 0 | 0 | 0 | private |
| grants | all | 0 | 0 | 0 | 0 | private |
| proposals | all | 0 | 0 | 0 | 0 | private |
| notices | all | 0 | 0 | 0 | 0 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| catalog_foods | 1500 | 2 | 2 | 9 MB | 2026-12 1500 | 1500 | 100.0% |

## Seed clocks

- evidence/data/dataset-export.json: 2026-11-18T09:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- catalog_foods: fdc-170005, fdc-172892, fdc-2644286

## Review notes (advisory)

- catalog_foods: 1500 in the seed against 8217 on the product (FoodData Central's own count for the two releases the catalog samples: Foundation Foods 424 + SR Legacy 7,793 (FDC API totalHits per dataType and the release documentation). Cronometer itself publishes no catalog total; for the query "apple" the FDC API returns 95 Foundation and SR Legacy foods and Morselog's search returns 33)

## Evidence checks

PASS
