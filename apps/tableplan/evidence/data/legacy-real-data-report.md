# Real data: tableplan mirroring Spoonfed

Collected sources (dataset.json): spoonfed-demo-lunch-menu-20261202 (2026-12-02), menu-921a0a8dc7 (2026-12-13), menu-72b615fcb3 (2026-12-13), menu-f50e0b9c2a (2026-12-13), menu-3bc77955b9 (2026-12-13), menu-bcedec4de7 (2026-12-13), menu-35264bcff2 (2026-12-13), menu-4d5dce1aee (2026-12-13), menu-3f7eface72 (2026-12-14), menu-38dfbb3c45 (2026-12-14), menu-062be5e502 (2026-12-14), menu-db62a0df9e (2026-12-14), menu-d099ea987e (2026-12-14), menu-d8d5f0aaeb (2026-12-14), menu-df65b5a3b0 (2026-12-14), photo-package-1 (?), photo-package-2 (?), photo-package-3 (?), photo-package-4 (?), photo-package-5 (?), photo-package-6 (?), photo-banner (?), photo-drinks (?), photo-snacks (?)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| menus | 2026-12 | 30 | 0 | 0 | 0 | real+mixed 100% |
| prices | 2026-12 | 151 | 0 | 0 | 0 | real+mixed 100% |
| portions | 2026-12 | 14 | 0 | 0 | 0 | real+mixed 100% |
| items | 2026-12 | 266 | 0 | 0 | 0 | real+mixed 100% |
| dietary | 2026-12 | 137 | 0 | 0 | 0 | real+mixed 100% |
| windows | 2026-12 | 2 | 0 | 0 | 0 | real+mixed 100% |
| charges | 2026-12 | 1 | 0 | 0 | 0 | real+mixed 100% |
| occasions | all | 0 | 0 | 0 | 96 | private |
| candidates | all | 0 | 0 | 0 | 123 | private |
| quotes | all | 0 | 0 | 0 | 123 | private |
| orders | all | 0 | 0 | 0 | 96 | private |
| invoices | all | 0 | 0 | 0 | 80 | private |
| notices | all | 0 | 0 | 0 | 368 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| menus | 30 | 19 | 19 | 5 MB | 2026-12 30 | 30 | 100.0% |
| prices | 151 | 19 | 19 | 5 MB | 2026-12 151 | 151 | 100.0% |
| portions | 14 | 9 | 9 | 2 MB | 2026-12 14 | 14 | 100.0% |
| items | 266 | 19 | 19 | 5 MB | 2026-12 266 | 266 | 100.0% |
| dietary | 137 | 17 | 17 | 4 MB | 2026-12 137 | 137 | 100.0% |
| windows | 2 | 2 | 2 | 0 MB | 2026-12 2 | 2 | 100.0% |
| charges | 1 | 1 | 1 | 0 MB | 2026-12 1 | 1 | 100.0% |

## Seed clocks

- fixtures/legacy/history/customer-1.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-2.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-3.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-4.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-5.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-6.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-7.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-8.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-9.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-10.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-11.json: 2027-01-01T05:00:00Z
- fixtures/legacy/history/customer-12.json: 2027-01-01T05:00:00Z

## Examples: the saved page with personal data redacted beside the stored record

- prices: prices-8, prices-97
- items: items-90

## Review notes (advisory)

- menus: 30 in the seed against 30 on the product (Demo sites Dec 15 and merchant Dec 16 at noon. Count distinct entries per menu, excluding duplicate Includes markup.)

- menus: filter category has values with fewer than 5 records: {'Breakfast': 4, 'Lunch Bundles': 4, 'Lunch': 2, 'Sandwich Platters & Individual Sandwiches': 2, 'Bowl Food': 2, 'Sharing Buffets & Grazing Platters': 1, 'Cakes, Bakes & Snacks': 2, 'Salads - Sharing & Individual': 2, 'Finger Food': 2, 'Dessert Items': 3, 'Drinks': 4, 'Savoury & Sweet Snacks': 2}

- items: 266 in the seed against 266 on the product (Demo sites Dec 15 and merchant Dec 16 at noon. Count distinct entries per menu, excluding duplicate Includes markup.)

## Evidence checks

FAIL

- prices: 1 drawn examples lack their side-by-side picture in evidence/data/examples/ (e.g. prices-97)
