# Record kinds: Morselog, mirroring Cronometer

Written by `tools/real-data.cjs`; do not edit.

Collected: USDA FoodData Central on 2026-12-18 and 2026-12-22, the 2024 Adult Compendium of Physical Activities on 2026-12-23 (UTC). Nothing was collected from Cronometer. Seed: `apps/morselog/seeds/default.json`, checked through the export `apps/morselog/evidence/data/dataset-export.json`.
Window: 2025-01-01 to 2026-12-31. The account opens on 2025-01-02; the clock is 2026-11-18T09:00:00-08:00. Counting timezone: America/Los_Angeles.

## How many are real

| Record kind | Real, from USDA | Real, from the Compendium | Collected from Cronometer | Synthetic | `public_fields` | `identifying_fields` |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| catalog foods (`catalog_foods`) | 18,770 | 0 | 0 | 0 | `name` | none |
| exercise activities (`activities`) | 0 | 1,111 | 0 | 0 | `name` | none |
| profile (`profile`) | 0 | 0 | 0 | 1 | none (private) | none |
| days (`days`) | 0 | 0 | 0 | 146 | none (private) | none |
| entries (`entries`) | 0 | 0 | 0 | 8,675 | none (private) | none |
| custom foods (`custom_foods`) | 0 | 0 | 0 | 40 | none (private) | none |
| recipes (`recipes`) | 0 | 0 | 0 | 25 | none (private) | none |
| target versions (`target_versions`) | 0 | 0 | 0 | 10 | none (private) | none |
| readings (`biometrics`) | 0 | 0 | 0 | 815 | none (private) | none |
| exercise (`exercise`) | 0 | 0 | 0 | 300 | none (private) | none |
| water (`water`) | 0 | 0 | 0 | 362 | none (private) | none |
| fasts (`fasts`) | 0 | 0 | 0 | 37 | none (private) | none |
| weight goals (`weight_goals`) | 0 | 0 | 0 | 2 | none (private) | none |
| own measures (`custom_measures`) | 0 | 0 | 0 | 3 | none (private) | none |
| macro templates (`macro_templates`) | 0 | 0 | 0 | 4 | none (private) | none |
| macro schedules (`macro_schedules`) | 0 | 0 | 0 | 4 | none (private) | none |
| day targets (`day_targets`) | 0 | 0 | 0 | 5 | none (private) | none |
| saved meals (`saved_meals`) | 0 | 0 | 0 | 10 | none (private) | none |
| repeating items (`repeat_items`) | 0 | 0 | 0 | 5 | none (private) | none |
| favourites (`favorites`) | 0 | 0 | 0 | 14 | none (private) | none |
| shares (`grants`) | 0 | 0 | 0 | 3 | none (private) | none |
| proposals (`proposals`) | 0 | 0 | 0 | 3 | none (private) | none |
| notices (`notices`) | 0 | 0 | 0 | 10 | none (private) | none |
| catalog corrections (`catalog_corrections`) | 0 | 0 | 0 | 0 | none (private) | none |
| **Total** | **18,770** | **1,111** | **0** | **10,474** |  |  |

`mixed` and `filled` are not used. The profile is counted here; Core counts the other 10,473 seed records.

## Record kinds

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| catalog foods | yes | no | `fdc-foundation-2026-10`, `fdc-sr-legacy-2018-04`, `fdc-survey-2024-10`, `fdc-branded-2026-10` (https://fdc.nal.usda.gov/download-datasets, CC0-1.0) | 2,023,861 | 18,770 (`data/catalog.json`, App package) | 18,770 / 0 / 0 / 0 |  |
| exercise activities | yes | no | `compendium-2024` (https://pacompendium.com/adult-compendium/, free to use unchanged and cited) | 1,111 | 1,111 (`data/met.json`, App package) | 1,111 / 0 / 0 / 0 |  |
| default targets (`data/dri.json`) | yes | no | `dga`, `nih-ods` | transcribed tables | App package, no record IDs | real, not a checked kind |  |
| profile | no | no | `seed-generator` |  | 1 | 0 / 0 / 0 / 1 | the account holder's profile and settings |
| days | no | no | `seed-generator` |  | 146 | 0 / 0 / 0 / 146 | her diary days: notes, completed and reopened |
| entries | no | no | `seed-generator` |  | 8,675 | 0 / 0 / 0 / 8,675 | her diary entries with their edits and deletions. Each points at a real catalog food, a food of hers or a recipe of hers, and copies no nutrient value |
| custom foods | no | no | `seed-generator` |  | 40 | 0 / 0 / 0 / 40 | foods she typed in from labels and restaurant estimates, with their revisions |
| recipes | no | no | `seed-generator` |  | 25 | 0 / 0 / 0 / 25 | her recipes. Mixed in the proposal's sense: their ingredients are real FoodData Central foods (or her own granola); names, amounts and servings are generated |
| target versions | no | no | `seed-generator` |  | 10 | 0 / 0 / 0 / 10 | her target history, with the cardiologist's 1,500 mg sodium cap from 2026-10-15 |
| readings | no | no | `seed-generator` |  | 815 | 0 / 0 / 0 / 815 | her weight, blood pressure, sleep, laboratory and other readings |
| exercise | no | no | `seed-generator` |  | 300 | 0 / 0 / 0 / 300 | what she did and for how long. Its activity codes and MET values are the Compendium's |
| water | no | no | `seed-generator` |  | 362 | 0 / 0 / 0 / 362 | the water she logged |
| fasts | no | no | `seed-generator` |  | 37 | 0 / 0 / 0 / 37 | her fasts |
| weight goals | no | no | `seed-generator` |  | 2 | 0 / 0 / 0 / 2 | her weight goals |
| own measures | no | no | `seed-generator` |  | 3 | 0 / 0 / 0 / 3 | measures she defined for herself |
| macro templates | no | no | `seed-generator` |  | 4 | 0 / 0 / 0 / 4 | her named macro plans |
| macro schedules | no | no | `seed-generator` |  | 4 | 0 / 0 / 0 / 4 | the weekday plan of those templates |
| day targets | no | no | `seed-generator` |  | 5 | 0 / 0 / 0 / 5 | targets she set for single days |
| saved meals | no | no | `seed-generator` |  | 10 | 0 / 0 / 0 / 10 | groups of foods she saved, each pointing at catalog foods, her foods and her recipes |
| repeating items | no | no | `seed-generator` |  | 5 | 0 / 0 / 0 / 5 | items she adds to every week |
| favourites | no | no | `seed-generator` |  | 14 | 0 / 0 / 0 / 14 | the foods she starred |
| shares | no | no | `seed-generator` |  | 3 | 0 / 0 / 0 / 3 | what she shares with a coach, a dietitian and a friend, all invented |
| proposals | no | no | `seed-generator` |  | 3 | 0 / 0 / 0 / 3 | target changes her invented dietitian proposed |
| notices | no | no | `seed-generator` |  | 10 | 0 / 0 / 0 / 10 | the messages about shares and proposals |
| catalog corrections | no | no |  |  | 0 | - | corrections that arrive only as the morselog.catalog.corrected Infra event; none in the default seed |

The synthetic records are the account's own records, which no source publishes: generated by tools/generate-seeds.cjs for one invented person.

## Local collection

| Record kind | Records | By source | By month collected | Files | Bytes | Dates | SHA-256 of the sorted file list |
| --- | ---: | --- | --- | ---: | ---: | --- | --- |
| catalog foods | 2,023,861 | `fdc-foundation-2026-10` 424, `fdc-sr-legacy-2018-04` 7,793, `fdc-survey-2024-10` 5,432, `fdc-branded-2026-10` 2,010,212 | 2026-12 2,023,861 | 4 | 465,564,421 | 2026-12-18, 2026-12-22 | `e54b5d52076663ff273d04f207ac6d6362aec8bf7bf704f9413347615b9b7f84` |
| exercise activities | 1,111 | `compendium-2024` 1,111 | 2026-12 1,111 | 22 | 1,556,363 | 2026-12-23 | `9003a78f4c3977d66d22dfe60edcf655fad00459e4f83a699b792320b3566949` |

The files are the four release archives as downloaded and the 22 heading pages as saved. They stay outside the repository; anyone can download the archives again and compare the SHA-256.

| FDC release | Published | FDC's own count | Usable after the rules | In the catalog | Used by the seed | Archive SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `fdc-foundation-2026-10` (Foundation Foods) | 2026-10-29 | 424 | 364 | 282 | 37 | `c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a` |
| `fdc-sr-legacy-2018-04` (SR Legacy) | 2018-04 | 7,793 | 7,402 | 7,389 | 115 | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` |
| `fdc-survey-2024-10` (Survey (FNDDS)) | 2024-10-31 | 5,432 | 5,203 | 5,104 | 1 | `5ccc25ec2777a8982fbb61378a42f415316173eb11e48c9a8ba4cb19f5a4f29c` |
| `fdc-branded-2026-10` (Branded Foods) | 2026-10-29 | 2,010,212 (443,370 barcodes) | 180,856 | 5,995 | 0 | `8083c1ee3d64d34b2ce5339bfca691b5c46cc675e51a938a64cb7c7eb9eab5e5` |
| **Total** |  | **2,023,861** | **193,825** | **18,770** | **153** |  |

## How the records were chosen

Collected: the four FoodData Central releases in full, 2,023,861 foods (Foundation Foods 424, SR Legacy 7,793, Survey (FNDDS) 5,432, and 2,010,212 Branded Foods label records, which cover 443,370 barcodes), and the 1,111 activities on the 22 heading pages of the 2024 Adult Compendium. Nothing was collected from Cronometer. Generic foods: every Foundation, SR Legacy and Survey food that passes the rules is in the catalog, 12,775 of 13,649. Left out: baby food, formula and human milk, "industrial" items, foods without a food group, foods without energy, protein, fat or carbohydrate (or with a negative value), and of foods with the same name all but the one with household portions or more nutrients. Branded foods: 5,995 of 180,856 usable products (sold in the United States, label data from 2021-01-01 or later, a serving size with a household measure, one record per barcode). First the 366 of 397 widely sold products of tools/known-products.txt that have a usable record; then a sample with a quota for each of FDC's 191 branded categories in proportion to the square root of its size, taking one product of each brand in turn. No random numbers are used. Why the shares differ from the collection: 99.3% of what was collected is packaged-food label records, which report about 14 nutrients each. The generic foods report about 53 and are the usual choice for food cooked at home, so all of them are taken and packaged foods are sampled. Activities: all 1,111, unchanged. The seed's person records are generated (tools/generate-seeds.cjs --seed default, mulberry32 seed 20261118). They point at 153 different catalog foods (37 Foundation Foods, 115 SR Legacy, 1 Survey (FNDDS)) and 17 Compendium activities, picked by the generator's written meal and training plans. Rules and counts: tools/build-catalog.cjs, data/catalog-manifest.json, data/PROVENANCE.md.

The source's own count: 2,023,861 catalog foods (2026-12-22): FoodData Central's own count of the four releases: Foundation Foods 424 and SR Legacy 7,793 (totalHits of its API, 2026-12-18), Survey (FNDDS) 5,432 and Branded Foods 2,010,212 label records (the lists inside the downloads, 2026-12-22). For "apple" in Foundation and SR Legacy its API returns 95 foods; the catalog holds 63 of those two releases with the word in the name, and 210 over all four. Cronometer's database was not read or counted. 1,111 exercise activities (2026-12-23): the activities listed on the 22 heading pages of the 2024 Adult Compendium of Physical Activities (https://pacompendium.com/adult-compendium/).

## Notes

- **Cronometer.** Its terms forbid republishing its data or using it for research or AI, so no food, nutrient, activity or preset was taken from it. Pages saved in the author's own browser session served as a layout reference only and are not in the repository.
- **The catalog and the activities are checked through an export.** `check_real_data.py` requires every kind to be an array in every seed file and scans all strings of each file. These two lists are package data, not part of the seed, and their files also hold download addresses, which the scan would flag. `tools/real-data.cjs` therefore writes `evidence/data/dataset-export.json` from `data/catalog.json`, `data/met.json` and `seeds/default.json`; `--check` rebuilds it and requires the same bytes. The SHA-256 of each input is in `real-data.json` under `export`.
- **Recipes.** The proposal calls recipes built from real foods `mixed`. They are private records, which the check requires to be `synthetic`, so `labels.json` labels them synthetic and gives that reason. `evidence/coverage/coverage.md` shows them as mixed.
- **Names of branded foods.** FoodData Central keeps the brand and the description of a label record in two fields, often in capitals. The catalog joins them ("Swanson, Sipping Chicken Bone Broth"), leaves out a brand or flavour that is repeated, and writes capitals as ordinary case; the household measure of the serving is written out the same way. No nutrient value or serving weight was changed.
- **Default targets** (`data/dri.json`, from the Dietary Guidelines and NIH ODS) are real public values without record IDs. They are declared in `contribution/dataset.json` and documented in `data/PROVENANCE.md`.
- **Lists written for the App.** The fasting patterns, macro presets and measures (`data/fasting.json`, `data/macro-presets.json`, `data/measures.json`) are Morselog's own, from general public knowledge. They are settings, not records.
- **Examples.** The check draws three real records with a seed taken from `labels.json`. Each picture in `evidence/data/examples/` puts the source's own page beside the stored record (`evidence/data/examples/capture.py`). There is no personal data on either side. The FoodData Central page rounds what it shows; the record keeps the download's values to four significant digits.

Commands, from the repository root:

```sh
node apps/morselog/tools/real-data.cjs               # write the evidence and run the check
node apps/morselog/tools/real-data.cjs --check       # everything current, check passes
node apps/morselog/tools/real-data.cjs --raw <raw>   # after a new download: count the local collection first
```
