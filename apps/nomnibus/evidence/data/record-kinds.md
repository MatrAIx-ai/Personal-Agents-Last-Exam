# Record kinds: Nomnibus

No product records are used. The approved scope (proposal #302, §1 and §4) names a workflow reference for the workflows only and excludes its names, menus, prices and data; it plans no crawling. Collected: 2026-12-14 (FoodData Central, the BLS index on FRED, the FDA allergen page). Seed: `data/default-seed.json` at 2026-12-02T09:00:00-06:00. Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Chicago.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| ingredients | yes (USDA FoodData Central) | no | `fdc-sr-legacy`, `fdc-fndds-2021-2023` | 13,225 foods (7,793 SR Legacy, 5,432 FNDDS) | 231 | 0 / 231 / 0 / 0 | |
| restaurants | no: the employer's program data | no | | | 28 | 0 / 0 / 0 / 28 | In the modelled program the restaurant roster is visible only inside an employee account. The approved scope invents it: coined, web-checked names; no third-party menus or text |
| components | no: the employer's program data | no | | | 74 | 0 / 0 / 0 / 74 | The program menus are visible only inside an employee account and are invented by the approved scope; compositions use the real ingredient table |
| dishes | no: the employer's program data | no | | | 346 | 0 / 0 / 0 / 346 | The program menus and prices are visible only inside an employee account and are invented by the approved scope; compositions are grounded in the FNDDS templates and the real ingredient table, allergens are derived from it, and prices follow the BLS index |
| policies, schedules, cancellations | no (the employer's and restaurants' internal records) | no | | | 3, 204, 11 | synthetic | no public source |
| cards, days, orders, charges, payments, reports, ratings, notices | no (her account) | no | | | 2, 492, 330, 9, 2, 12, 187, 152 | synthetic | no public source holds an employee's orders |
| profile (one object, not counted by the check) | no | no | | | 1 | synthetic | her own profile |

The BLS index (`fred-cusr0000sefv`) and the FNDDS templates are source data in `data/sources/`, not seed records: the index sets the drafted dishes' monthly price trend, the templates were given to the drafting prompts. The FDA page (`fda-food-allergies`) gives the nine allergen codes and, through `data/allergen-rules.json`, every ingredient's `contains` and `may_contain`.

How the seed was chosen from the local collection: every ingredient of the catalog is matched to one FDC food (229 SR Legacy, 2 FNDDS; 10 of them labelled FDC nearest matches in `data/sources/fdc-foods.json`), and only its FDC ID and kcal per 100 g enter the seed.

The product's own count: not applicable; no product records are used.

Advisory notes and exceptions: none expected. The coverage and loading evidence is in `evidence/coverage.md`.
