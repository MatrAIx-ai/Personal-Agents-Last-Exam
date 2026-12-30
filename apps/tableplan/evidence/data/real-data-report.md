# Real data: tableplan mirroring Birley Sandwiches on Spoonfed

Collected sources (dataset.json): spoonfed-demo-lunch-menu-20261202 (2026-12-02), menu-921a0a8dc7 (2026-12-13), menu-72b615fcb3 (2026-12-13), menu-f50e0b9c2a (2026-12-13), menu-3bc77955b9 (2026-12-13), menu-bcedec4de7 (2026-12-13), menu-35264bcff2 (2026-12-13), menu-4d5dce1aee (2026-12-13), menu-3f7eface72 (2026-12-15), menu-38dfbb3c45 (2026-12-15), menu-062be5e502 (2026-12-15), menu-db62a0df9e (2026-12-15), menu-d099ea987e (2026-12-15), menu-d8d5f0aaeb (2026-12-15), menu-df65b5a3b0 (2026-12-15), birley-store-215 (2026-12-29)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| selections | 2026-12 | 54 | 0 | 0 | 0 | real+mixed 100% |
| boundaries | 2026-12 | 38 | 0 | 0 | 0 | real+mixed 100% |
| categories | 2026-12 | 9 | 0 | 0 | 0 | real+mixed 100% |
| menus | 2026-12 | 15 | 7 | 0 | 0 | real+mixed 100% |
| items | 2026-12 | 62 | 144 | 0 | 0 | real+mixed 100% |
| branding | 2026-12 | 1 | 0 | 0 | 0 | real+mixed 100% |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| selections | 54 | 54 | 54 | 1 MB | 2026-12 54 | 54 | 100.0% |
| boundaries | 38 | 38 | 38 | 1 MB | 2026-12 38 | 38 | 100.0% |
| categories | 324 | 54 | 54 | 1 MB | 2026-12 324 | 9 | 2.8% |
| menus | 756 | 324 | 324 | 117 MB | 2026-12 756 | 22 | 2.9% |
| items | 7155 | 324 | 324 | 117 MB | 2026-12 7155 | 206 | 2.9% |
| branding | 54 | 54 | 54 | 1 MB | 2026-12 54 | 1 | 1.9% |

## Distributions, local collection against the seed

- menus.category (distance 15%): Dessert Items 18%→14%, Drinks 14%→9%, Lunch Bundles 14%→18%, Savoury & Sweet Snacks 14%→9%, Breakfast Bundles 11%→14%, Breakfasts 11%→14%, Salads - Sharing & Individual 7%→9%, Sandwich Platters & Individual Sandwiches 7%→9%
- items.category (distance 15%): Savoury & Sweet Snacks 19%→12%, Lunch Bundles 17%→22%, Breakfasts 16%→20%, Dessert Items 16%→11%, Drinks 11%→7%, Sandwich Platters & Individual Sandwiches 9%→12%, Breakfast Bundles 5%→7%, Salads - Sharing & Individual 4%→5%

## Seed clocks

- evidence/data/birley/catalogue.json: 2026-12-29T02:33:35.793Z

## Examples: the saved page with personal data redacted beside the stored record

- boundaries: b215-boundaries-4597_7f60_c6c0_a4dc
- selections: b215-selections-e5a4_cba2_c45e_01db
- items: b215-items-b3eb_c78f_e912_28d8

## Review notes (advisory)

- menus: 22 in the seed against 22 on the product (Distinct menu IDs or menu, section and item ID tuples in all selected category pages)

- menus: filter category has values with fewer than 5 records: {'Breakfast Bundles': 3, 'Breakfasts': 3, 'Dessert Items': 3, 'Savoury & Sweet Snacks': 2, 'Drinks': 2, 'Lunch Bundles': 4, 'Sandwich Platters & Individual Sandwiches': 2, 'Sharing Buffets & Grazing Platters': 1, 'Salads - Sharing & Individual': 2}

- items: 206 in the seed against 206 on the product (Distinct menu IDs or menu, section and item ID tuples in all selected category pages)

## Evidence checks

PASS
