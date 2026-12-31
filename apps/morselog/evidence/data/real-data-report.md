# Real data: morselog mirroring Cronometer

Collected sources (dataset.json): fdc-foundation-2026-10 (2026-12-17), fdc-sr-legacy-2018-04 (2026-12-17), fdc-survey-2024-10 (2026-12-22), fdc-branded-2026-10 (2026-12-22), menustat-2018 (2026-12-31), menustat-2017 (2026-12-31), dga (2026-12-17), nih-ods (2026-12-17), compendium-2024 (2026-12-22)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| catalog_foods | all | 31797 | 0 | 0 | 0 | real+mixed 100% |
| activities | all | 1111 | 0 | 0 | 0 | real+mixed 100% |
| profile | all | 0 | 0 | 0 | 100 | private |
| days | all | 0 | 0 | 0 | 5920 | private |
| entries | all | 0 | 0 | 0 | 162368 | private |
| custom_foods | all | 0 | 0 | 0 | 726 | private |
| recipes | all | 0 | 0 | 0 | 75 | private |
| target_versions | all | 0 | 0 | 0 | 258 | private |
| biometrics | all | 0 | 0 | 0 | 21069 | private |
| exercise | all | 0 | 0 | 0 | 7864 | private |
| water | all | 0 | 0 | 0 | 1865 | private |
| fasts | all | 0 | 0 | 0 | 295 | private |
| periods | all | 0 | 0 | 0 | 85 | private |
| weight_goals | all | 0 | 0 | 0 | 38 | private |
| custom_measures | all | 0 | 0 | 0 | 35 | private |
| macro_templates | all | 0 | 0 | 0 | 16 | private |
| macro_schedules | all | 0 | 0 | 0 | 10 | private |
| day_targets | all | 0 | 0 | 0 | 8 | private |
| saved_meals | all | 0 | 0 | 0 | 59 | private |
| repeat_items | all | 0 | 0 | 0 | 32 | private |
| favorites | all | 0 | 0 | 0 | 538 | private |
| grants | all | 0 | 0 | 0 | 81 | private |
| proposals | all | 0 | 0 | 0 | 44 | private |
| notices | all | 0 | 0 | 0 | 134 | private |
| catalog_corrections | all | 0 | 0 | 0 | 0 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| catalog_foods | 2089080 | 6 | 6 | 488 MB | 2026-12 2089080 | 31797 | 1.5% |
| activities | 1111 | 22 | 22 | 2 MB | 2026-12 1111 | 1111 | 100.0% |

## Distributions, local collection against the seed

- catalog_foods.release (distance 77%): fdc-branded-2026-10 96%→19%, menustat-2017 2%→5%, menustat-2018 1%→35%, fdc-sr-legacy-2018-04 0%→23%, fdc-survey-2024-10 0%→16%, fdc-foundation-2026-10 0%→1%
- catalog_foods.category (distance 36%): sweets 13%→7%, beverages 11%→10%, soups-sauces 11%→6%, snacks 10%→3%, meals-sides 10%→37%, baked-goods 9%→8%, dairy-eggs 8%→3%, nuts-seeds 5%→1%

## Seed clocks

- evidence/data/dataset-export.json: 2026-11-18T09:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- catalog_foods: fdc-2775682, fdc-170195, fdc-174923

## Review notes (advisory)

- catalog_foods.release: the seed's distribution is 77% away from the local collection; the selection rule should say why

- catalog_foods.category: the seed's distribution is 36% away from the local collection; the selection rule should say why

- catalog_foods: 31797 in the seed against 2089080 on the product (everything the six releases list: Foundation Foods 424, SR Legacy 7,793, Survey (FNDDS) 5,432, Branded Foods 2,010,212, MenuStat (New York City), January 2018 30,120, MenuStat (New York City), January 2017 35,099. For "apple" in Foundation and SR Legacy the API of FoodData Central returns 95 foods (2026-12-18); the App holds 63 of those two releases with the word in the source's name, and 320 over all six. Cronometer's database was not read or counted)

- activities: 1111 in the seed against 1111 on the product (the activities on the 22 heading pages of the 2024 Adult Compendium of Physical Activities (https://pacompendium.com/adult-compendium/))

- activities: filter category has values with fewer than 5 records: {'sexual-activity': 3}

## Evidence checks

PASS
