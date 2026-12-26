# Real data: morselog mirroring Cronometer

Collected sources (dataset.json): fdc-foundation-2026-10 (2026-12-17), fdc-sr-legacy-2018-04 (2026-12-17), fdc-survey-2024-10 (2026-12-22), fdc-branded-2026-10 (2026-12-22), dga (2026-12-17), nih-ods (2026-12-17), compendium-2024 (2026-12-22)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| catalog_foods | all | 18770 | 0 | 0 | 0 | real+mixed 100% |
| activities | all | 1111 | 0 | 0 | 0 | real+mixed 100% |
| profile | all | 0 | 0 | 0 | 1 | private |
| days | all | 0 | 0 | 0 | 146 | private |
| entries | all | 0 | 0 | 0 | 8675 | private |
| custom_foods | all | 0 | 0 | 0 | 40 | private |
| recipes | all | 0 | 0 | 0 | 25 | private |
| target_versions | all | 0 | 0 | 0 | 10 | private |
| biometrics | all | 0 | 0 | 0 | 815 | private |
| exercise | all | 0 | 0 | 0 | 300 | private |
| water | all | 0 | 0 | 0 | 362 | private |
| fasts | all | 0 | 0 | 0 | 37 | private |
| weight_goals | all | 0 | 0 | 0 | 2 | private |
| custom_measures | all | 0 | 0 | 0 | 3 | private |
| macro_templates | all | 0 | 0 | 0 | 4 | private |
| macro_schedules | all | 0 | 0 | 0 | 4 | private |
| day_targets | all | 0 | 0 | 0 | 5 | private |
| saved_meals | all | 0 | 0 | 0 | 10 | private |
| repeat_items | all | 0 | 0 | 0 | 5 | private |
| favorites | all | 0 | 0 | 0 | 14 | private |
| grants | all | 0 | 0 | 0 | 3 | private |
| proposals | all | 0 | 0 | 0 | 3 | private |
| notices | all | 0 | 0 | 0 | 10 | private |
| catalog_corrections | all | 0 | 0 | 0 | 0 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| catalog_foods | 2023861 | 4 | 4 | 466 MB | 2026-12 2023861 | 18770 | 0.9% |
| activities | 1111 | 22 | 22 | 2 MB | 2026-12 1111 | 1111 | 100.0% |

## Distributions, local collection against the seed

- catalog_foods.release (distance 67%): fdc-branded-2026-10 99%→32%, fdc-sr-legacy-2018-04 0%→39%, fdc-survey-2024-10 0%→27%, fdc-foundation-2026-10 0%→2%
- catalog_foods.category (distance 29%): sweets 13%→6%, soups-sauces 12%→6%, snacks 11%→5%, beverages 11%→9%, baked-goods 9%→9%, meals-sides 9%→15%, dairy-eggs 9%→6%, nuts-seeds 5%→2%

## Seed clocks

- evidence/data/dataset-export.json: 2026-11-18T09:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- catalog_foods: fdc-171865, fdc-172153, fdc-171983

## Review notes (advisory)

- catalog_foods.release: the seed's distribution is 67% away from the local collection; the selection rule should say why

- catalog_foods: 18770 in the seed against 2023861 on the product (FoodData Central's own count of the four releases: Foundation Foods 424 and SR Legacy 7,793 (totalHits of its API, 2026-12-18), Survey (FNDDS) 5,432 and Branded Foods 2,010,212 label records (the lists inside the downloads, 2026-12-22). For "apple" in Foundation and SR Legacy its API returns 95 foods; the catalog holds 63 of those two releases with the word in the name, and 210 over all four. Cronometer's database was not read or counted)

- activities: 1111 in the seed against 1111 on the product (the activities listed on the 22 heading pages of the 2024 Adult Compendium of Physical Activities (https://pacompendium.com/adult-compendium/))

- activities: filter category has values with fewer than 5 records: {'sexual-activity': 3}

## Evidence checks

PASS
