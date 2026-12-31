# Real data: framewright mirroring LensCrafters

Collected sources (dataset.json): store (2026-12-30)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| frames | 2026-12 | 0 | 19 | 0 | 0 | real+mixed 100% |
| favorites | all | 0 | 0 | 0 | 2 | private |
| payment_methods | all | 0 | 0 | 0 | 2 | private |
| wearers | all | 0 | 0 | 0 | 3 | private |
| prescriptions | all | 0 | 0 | 0 | 4 | private |
| orders | all | 0 | 0 | 0 | 4 | private |
| returns | all | 0 | 0 | 0 | 1 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| frames | 19 | 1 | 1 | 0 MB | 2026-12 19 | 19 | 100.0% |

## Seed clocks

- fixtures/minimal.json: 2027-01-12T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- frames: frm-versace-ve1287, frm-versace-ve3328, frm-gucci-gg1044o

## Review notes (advisory)

- frames: 19 in the seed against 1881 on the product (Prescription Eyeglasses, the whole list, default order)

- frames: filter brand has values with fewer than 5 records: {'Ralph by Ralph Lauren': 1, 'Miu Miu': 4, 'Burberry': 3, 'Versace': 4, 'Prada': 2, 'Ray-Ban': 2, 'Gucci': 2, 'Oakley': 1}

- frames: filter shape has values with fewer than 5 records: {'oval': 4, 'pilot': 2, 'round': 1}

- frames: filter material_family has values with fewer than 5 records: {'mixed': 4, 'metal': 2, 'plastic': 2}

## Evidence checks

PASS
