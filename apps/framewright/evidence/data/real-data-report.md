# Real data: framewright mirroring LensCrafters

Collected sources (dataset.json): store (2026-12-30), commons-pictures (2027-01-01)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| frames | 2026-12 | 0 | 13 | 0 | 0 | real+mixed 100% |
| frames | 2027-01 | 0 | 3 | 0 | 0 | real+mixed 100% |
| favorites | all | 0 | 0 | 0 | 2 | private |
| payment_methods | all | 0 | 0 | 0 | 2 | private |
| wearers | all | 0 | 0 | 0 | 3 | private |
| prescriptions | all | 0 | 0 | 0 | 4 | private |
| orders | all | 0 | 0 | 0 | 4 | private |
| returns | all | 0 | 0 | 0 | 1 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| frames | 22 | 2 | 2 | 0 MB | 2026-12 19, 2027-01 3 | 16 | 72.7% |

## Seed clocks

- fixtures/minimal.json: 2027-01-12T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- frames: frm-gucci-gg1424o, frm-miu-miu-mu-09xv, frm-versace-ve1285

## Review notes (advisory)

- frames: 16 in the seed against 1881 on the product (Prescription Eyeglasses, the whole list, default order)

- frames: filter brand has values with fewer than 5 records: {'Ralph by Ralph Lauren': 1, 'Burberry': 2, 'Versace': 3, 'Miu Miu': 1, 'Prada': 3, 'Ray-Ban': 4, 'Gucci': 1, 'Oakley': 1}

- frames: filter shape has values with fewer than 5 records: {'oval': 2, 'rectangle': 4, 'pilot': 1, 'round': 2, 'butterfly': 2}

- frames: filter material_family has values with fewer than 5 records: {'mixed': 1, 'metal': 3, 'plastic': 2}

- frames: filter size has values with fewer than 5 records: {'medium': 4}

## Evidence checks

PASS
