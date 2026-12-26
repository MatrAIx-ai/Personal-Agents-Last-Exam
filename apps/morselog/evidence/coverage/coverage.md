# Morselog default seed: coverage

Written by `tools/coverage.cjs` (do not edit by hand). Every number below was counted through the App's Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file.

## Seed and count

| Item | Value |
| :--- | :--- |
| Seed file | `apps/morselog/seeds/default.json` |
| Bytes / SHA-256 | 1,846,793 / `4ef3a31fc6391336ae552222b8dccc727b352f62f3f0c38764a9d7f8fcafaa59` |
| Clock (`virtual_now`) | 2026-11-18T09:00:00-08:00 |
| Time zone (all local dates) | America/Los_Angeles |
| Report window | 2025-01-01 to 2026-12-31 (the window every Environment reports on; this account opens on 2025-01-02 and its history runs to 2026-11-18, 686 days) |
| Core `env.load_seed` `loaded` | 10,473 objects = 10,473 seed records (profile and counters are not records); stored snapshot equals the seed: true |
| Provenance bundle | `morselog-default` (contribution/dataset.json scoped to the seed), Core automated check: pass |
| Agent reads | 8 windows of at most 92 days each for `diary.range`, `biometrics.list` and `exercise.list`, plus `recipes.list`, `foods.search`, `foods.get`, `targets.history`, `account.get`, `fasting.list`, `goals.get`, `measures.list`, `macros.list`, `meals.list`, `repeats.list`, `shares.list`, `proposals.list`, `notices.outbound`, `diary.get` |

Cross-checks (Agent view against the seed file):

- pass: diary.range covers every date of the window
- pass: live entries per date (diary.range)
- pass: day status per date (diary.range)
- pass: dates with a note (diary.range)
- pass: readings by id (biometrics.list)
- pass: readings by kind (biometrics.list)
- pass: exercise by id, code and minutes (exercise.list)
- pass: every exercise has its energy (exercise.list)
- pass: water, fasts, goals, own measures, macro plans, saved meals, repeats, favourites, proposals, notices (their lists and account.get)
- pass: shares by id and status, expiry worked out at the clock (shares.list)
- pass: recipes incl. archived (recipes.list)
- pass: active recipes (recipes.list, foods.search scope recipes)
- pass: custom foods: active (foods.search) + archived (foods.get)
- pass: target versions (targets.history)
- pass: catalog foods (foods.search scope catalog)
- pass: Core's env.load_seed `loaded` = App objects = seed records
- pass: stored snapshot equals the seed
- pass: comparison day 2026-11-16 (diary.get): 14 entries, capture order
- pass: every nutrient of the App, and how many of the 14 foods do not report it, on 2026-11-16 (diary.get)

## Headline

- 8,675 diary entries (8,557 live, 118 deleted, 425 edited; 572 history rows) on 621 of 686 days (90.5% logged; 65 unlogged days, 9.5%).
- Live entries pin 1,721 Foundation Foods, 5,585 SR Legacy, 1 Survey (FNDDS) catalog foods (121 distinct), 625 custom foods and 625 recipes.
- 146 day records (51 open, 90 completed, 5 reopened; 62 notes), 40 custom foods (53 versions), 25 recipes (35 versions), 10 target versions (8 self, 2 professional), 815 readings (306 weight, 14 waist, 10 plank hold, 3 grip strength, 40 body fat, 2 hba1c, 2 cholesterol total, 2 ldl cholesterol, 2 hdl cholesterol, 2 triglycerides, 2 vitamin d 25oh, 1 ferritin, 1 hemoglobin, 1 tsh, 24 glucose, 226 blood pressure, 47 steps, 43 resting heart rate, 10 stress, 8 mood, 61 sleep, 1 creatinine, 7 evening screen time; 704 from a device).
- 300 exercise entries on 261 days (290 of 17 Compendium activities, 10 of her own), 362 water entries on 76 days, 37 fasts, 2 weight goals (one reached, one active), 3 custom measures, 4 macro templates with 4 schedules and 5 day targets.
- 10 saved meals, 5 repeating items, 14 favourites; 3 shares (1 revoked, 1 expired, 1 active; weight is in none), 3 proposals (1 declined, 1 accepted, 1 pending) and 10 notices. Catalog corrections: 0 (they arrive as Infra events).
- Distinct local dates over all dated records (deduplicated across kinds): 662, from 2025-01-02 to 2026-11-30.

## Record kinds: real, mixed and synthetic

Labels follow `evidence/data/labels.json` (the env-real-data format; see `evidence/data/record-kinds.md`). Every person record is synthetic. The foods (FoodData Central) and the activities (2024 Adult Compendium) are real and ship as package data; they are not part of the seed, so Core's `loaded` does not count them. Nothing was collected from Cronometer: its terms forbid it, and the public sources cover the foods and activities.

| Kind | Where | Records | Real | Of these from Cronometer | Mixed | Synthetic | By source | Date field |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- | :--- |
| `catalog_foods` | package data (data/catalog.json), not in the seed | 18,770 | 18,770 | 0 | 0 | 0 | `fdc-foundation-2026-10` 282, `fdc-sr-legacy-2018-04` 7,389, `fdc-survey-2024-10` 5,104, `fdc-branded-2026-10` 5,995 | no (downloaded 2026-12-18 and 2026-12-22) |
| `activities` | package data (data/met.json), not in the seed | 1,111 | 1,111 | 0 | 0 | 0 | `compendium-2024` 1,111 | no (saved 2026-12-23) |
| `profile` | seed | 1 | 0 | 0 | 0 | 1 | `seed-generator` 1 | no |
| `days` | seed | 146 | 0 | 0 | 0 | 146 | `seed-generator` 146 | date |
| `entries` | seed | 8,675 | 0 | 0 | 0 | 8,675 | `seed-generator` 8,675 | date |
| `custom_foods` | seed | 40 | 0 | 0 | 0 | 40 | `seed-generator` 40 | versions[].created_at |
| `recipes` | seed | 25 | 0 | 0 | 25 | 0 | `seed-generator` 25 | versions[].created_at |
| `target_versions` | seed | 10 | 0 | 0 | 0 | 10 | `seed-generator` 10 | effective_from |
| `biometrics` | seed | 815 | 0 | 0 | 0 | 815 | `seed-generator` 815 | taken_at (local date) |
| `exercise` | seed | 300 | 0 | 0 | 0 | 300 | `seed-generator` 300 | date |
| `water` | seed | 362 | 0 | 0 | 0 | 362 | `seed-generator` 362 | date |
| `fasts` | seed | 37 | 0 | 0 | 0 | 37 | `seed-generator` 37 | start_at (local date) |
| `weight_goals` | seed | 2 | 0 | 0 | 0 | 2 | `seed-generator` 2 | effective_from |
| `custom_measures` | seed | 3 | 0 | 0 | 0 | 3 | `seed-generator` 3 | no |
| `macro_templates` | seed | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | created_at |
| `macro_schedules` | seed | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | effective_from |
| `day_targets` | seed | 5 | 0 | 0 | 0 | 5 | `seed-generator` 5 | date |
| `saved_meals` | seed | 10 | 0 | 0 | 0 | 10 | `seed-generator` 10 | created_at |
| `repeat_items` | seed | 5 | 0 | 0 | 0 | 5 | `seed-generator` 5 | from |
| `favorites` | seed | 14 | 0 | 0 | 0 | 14 | `seed-generator` 14 | added_at |
| `grants` | seed | 3 | 0 | 0 | 0 | 3 | `seed-generator` 3 | versions[].created_at |
| `proposals` | seed | 3 | 0 | 0 | 0 | 3 | `seed-generator` 3 | received_at |
| `notices` | seed | 10 | 0 | 0 | 0 | 10 | `seed-generator` 10 | at |
| `catalog_corrections` | seed | 0 | 0 | 0 | 0 | 0 | - | - |

Recipes are counted as mixed in the proposal's sense: all 173 ingredient rows pin real foods (115 fdc-sr-legacy-2018-04, 56 fdc-foundation-2026-10, 2 custom-food; 64 distinct catalog foods; the custom-food rows are her Homemade Granola), while the composition, servings and names are generated. The env-real-data checker requires private records to be labelled synthetic, so `labels.json` says synthetic with that reason.

## By month (local dates, America/Los_Angeles)

Records are dated by their own field: entries and days by `date`, readings by the local date of `taken_at`, target versions by `effective_from`, custom-food and recipe versions by the local date of `created_at`, the other kinds as in the table above. "Other" is every kind without a column of its own. "Mixed" = recipe versions; every other seed record is synthetic. The food columns split live entries by the source of the food they pin.

| Month | Entries (live) | Days | Readings | Exercise | Water | Fasts | Targets | Custom versions | Recipe versions | Other | Synthetic | Mixed | Distinct dates | Logged dates | Foundation refs | SR Legacy refs | Survey (FNDDS) refs | Branded refs | Custom refs | Recipe refs |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 496 (491) | 2 | 21 | 14 | 24 | 0 | 1 | 4 | 0 | 6 | 568 | 0 | 30 | 30 | 106 | 374 | 0 | 0 | 11 | 0 |
| 2025-02 | 404 (397) | 3 | 9 | 15 | 0 | 0 | 0 | 3 | 1 | 4 | 438 | 1 | 28 | 27 | 86 | 288 | 0 | 0 | 21 | 2 |
| 2025-03 | 457 (453) | 4 | 13 | 13 | 0 | 0 | 1 | 3 | 3 | 6 | 497 | 3 | 31 | 30 | 106 | 311 | 0 | 0 | 23 | 13 |
| 2025-04 | 417 (413) | 1 | 14 | 12 | 0 | 0 | 0 | 3 | 2 | 3 | 450 | 2 | 28 | 28 | 91 | 281 | 0 | 0 | 26 | 15 |
| 2025-05 | 428 (422) | 4 | 23 | 15 | 0 | 0 | 0 | 4 | 2 | 1 | 475 | 2 | 30 | 29 | 88 | 287 | 0 | 0 | 24 | 23 |
| 2025-06 | 428 (420) | 4 | 12 | 17 | 0 | 0 | 1 | 1 | 2 | 4 | 467 | 2 | 29 | 29 | 79 | 293 | 0 | 0 | 27 | 21 |
| 2025-07 | 403 (402) | 6 | 13 | 13 | 0 | 0 | 0 | 2 | 2 | 1 | 438 | 2 | 29 | 28 | 77 | 279 | 0 | 0 | 26 | 20 |
| 2025-08 | 254 (251) | 7 | 8 | 8 | 0 | 0 | 0 | 2 | 2 | 0 | 279 | 2 | 24 | 23 | 45 | 158 | 1 | 0 | 25 | 22 |
| 2025-09 | 420 (414) | 5 | 38 | 18 | 0 | 10 | 1 | 2 | 3 | 3 | 497 | 3 | 28 | 28 | 90 | 271 | 0 | 0 | 29 | 24 |
| 2025-10 | 336 (330) | 10 | 35 | 13 | 0 | 4 | 0 | 1 | 2 | 7 | 406 | 2 | 29 | 26 | 62 | 210 | 0 | 0 | 32 | 26 |
| 2025-11 | 407 (400) | 3 | 45 | 17 | 0 | 0 | 0 | 4 | 2 | 3 | 479 | 2 | 30 | 29 | 71 | 265 | 0 | 0 | 34 | 30 |
| 2025-12 | 363 (358) | 3 | 23 | 13 | 0 | 0 | 0 | 3 | 1 | 1 | 406 | 1 | 27 | 26 | 83 | 212 | 0 | 0 | 34 | 29 |
| 2026-01 | 375 (365) | 3 | 55 | 11 | 0 | 6 | 1 | 3 | 2 | 7 | 461 | 2 | 31 | 27 | 77 | 221 | 0 | 0 | 22 | 45 |
| 2026-02 | 356 (352) | 7 | 58 | 16 | 0 | 4 | 0 | 3 | 1 | 1 | 445 | 1 | 28 | 26 | 66 | 225 | 0 | 0 | 25 | 36 |
| 2026-03 | 353 (347) | 6 | 45 | 14 | 0 | 4 | 1 | 1 | 2 | 0 | 424 | 2 | 31 | 27 | 79 | 208 | 0 | 0 | 32 | 28 |
| 2026-04 | 345 (341) | 10 | 55 | 14 | 0 | 0 | 0 | 1 | 0 | 2 | 427 | 0 | 30 | 25 | 64 | 221 | 0 | 0 | 30 | 26 |
| 2026-05 | 293 (289) | 12 | 42 | 11 | 0 | 0 | 0 | 2 | 0 | 0 | 360 | 0 | 29 | 26 | 50 | 184 | 0 | 0 | 30 | 25 |
| 2026-06 | 331 (326) | 5 | 56 | 7 | 66 | 0 | 0 | 1 | 1 | 1 | 467 | 1 | 29 | 26 | 55 | 188 | 0 | 0 | 34 | 49 |
| 2026-07 | 383 (376) | 9 | 51 | 8 | 73 | 0 | 0 | 0 | 0 | 1 | 525 | 0 | 29 | 26 | 73 | 242 | 0 | 0 | 29 | 32 |
| 2026-08 | 404 (399) | 2 | 44 | 10 | 81 | 0 | 0 | 0 | 0 | 0 | 541 | 0 | 31 | 29 | 82 | 240 | 0 | 0 | 22 | 55 |
| 2026-09 | 342 (339) | 7 | 48 | 5 | 16 | 0 | 0 | 0 | 0 | 0 | 418 | 0 | 29 | 27 | 62 | 209 | 0 | 0 | 28 | 40 |
| 2026-10 | 433 (430) | 19 | 71 | 19 | 61 | 3 | 1 | 6 | 4 | 4 | 617 | 4 | 31 | 31 | 78 | 269 | 0 | 0 | 43 | 40 |
| 2026-11 | 247 (242) | 14 | 36 | 17 | 41 | 6 | 3 | 4 | 3 | 8 | 376 | 3 | 21 | 18 | 51 | 149 | 0 | 0 | 18 | 24 |
| 2026-12 | 0 (0) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Total** | 8,675 (8,557) | 146 | 815 | 300 | 362 | 37 | 10 | 53 | 35 | 63 | 10,461 | 35 | 662 (dedup.) | 621 | 1,721 | 5,585 | 1 | 0 | 625 | 625 |

The month table counts each version of a custom food (53), recipe (35) and share (6), so its synthetic plus mixed total (10,496) is the 10,473 records plus 26 later versions, less the 3 custom measures, which have no date. The profile (1 record, synthetic) has none either.

## Dates per kind

| Kind | Records | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | :--- | :--- |
| `days` | 146 | 146 | 2025-01-02 | 2026-11-17 |
| `entries` | 8,675 | 621 | 2025-01-02 | 2026-11-18 |
| `custom_food_versions` | 53 | 50 | 2025-01-06 | 2026-11-13 |
| `recipe_versions` | 35 | 34 | 2025-02-16 | 2026-11-14 |
| `target_versions` | 10 | 10 | 2025-01-02 | 2026-11-30 |
| `biometrics` | 815 | 464 | 2025-01-02 | 2026-11-18 |
| `exercise` | 300 | 261 | 2025-01-02 | 2026-11-18 |
| `water` | 362 | 76 | 2025-01-04 | 2026-11-17 |
| `fasts` | 37 | 37 | 2025-09-12 | 2026-11-14 |
| `weight_goals` | 2 | 2 | 2025-01-02 | 2026-01-05 |
| `macro_templates` | 4 | 3 | 2025-03-09 | 2026-01-04 |
| `macro_schedules` | 4 | 4 | 2025-03-10 | 2026-04-01 |
| `day_targets` | 5 | 5 | 2025-11-27 | 2026-11-26 |
| `saved_meals` | 10 | 10 | 2025-01-19 | 2026-10-26 |
| `repeat_items` | 5 | 5 | 2025-01-13 | 2026-10-19 |
| `favorites` | 14 | 13 | 2025-01-05 | 2026-11-02 |
| `grant_versions` | 6 | 6 | 2025-03-11 | 2026-11-03 |
| `proposals` | 3 | 3 | 2025-10-20 | 2026-11-17 |
| `notices` | 10 | 10 | 2025-03-11 | 2026-11-17 |
| **All (deduplicated)** |  | 662 | 2025-01-02 | 2026-11-30 |

Dates after the clock: tv-0009 takes effect on 2026-11-30; tv-0010 takes effect on 2026-11-23; dt-0005 is the target of 2026-11-26 (plans entered on 2026-11-17, all before the clock).

## Gaps

- Before the account: 2025-01-01 (the account opens on 2025-01-02).
- After the clock: 2026-11-19..2026-12-31 (43 days after the clock 2026-11-18T09:00:00-08:00, empty by design; only plans she made before it are dated there: tv-0009 takes effect on 2026-11-30; tv-0010 takes effect on 2026-11-23; dt-0005 is the target of 2026-11-26).
- Unlogged days before the clock (65): 2025-02-09, 2025-03-02, 2025-04-17, 2025-04-22, 2025-05-24, 2025-05-30, 2025-06-07, 2025-07-03, 2025-07-05, 2025-07-30, 2025-08-05, 2025-08-10..2025-08-11, 2025-08-13, 2025-08-16, 2025-08-20..2025-08-21, 2025-08-31, 2025-09-11, 2025-09-24, 2025-10-05, 2025-10-10..2025-10-11, 2025-10-25, 2025-10-27, 2025-11-06, 2025-12-21..2025-12-22, 2025-12-28..2025-12-30, 2026-01-01..2026-01-02, 2026-01-26, 2026-01-29, 2026-02-03, 2026-02-09, 2026-03-09, 2026-03-13, 2026-03-17, 2026-03-22, 2026-04-01, 2026-04-09, 2026-04-18, 2026-04-20, 2026-04-25, 2026-05-01..2026-05-02, 2026-05-08..2026-05-09, 2026-05-17, 2026-06-13, 2026-06-15, 2026-06-25, 2026-06-27, 2026-07-02, 2026-07-05, 2026-07-07, 2026-07-19, 2026-07-22, 2026-08-15..2026-08-16, 2026-09-07, 2026-09-09, 2026-09-11.
- Sparse by design: 2025-08-09..2025-08-17 Honolulu trip (-10:00), part-logged; 2026-05-16..2026-05-23 Boston trip (-04:00), part-logged; 2025-12-20..2026-01-04 winter holidays, lower logging.
- 2026-11-18 holds breakfast only (logged before 09:00).

## The food catalog (FoodData Central)

`data/catalog.json`: 18,770 foods, 7,083,170 bytes, SHA-256 `b3f4b6ec80dfb16e8a1bf9aa8bf8dc86e8bc614afee71f1665632e459ec40edd`. Every Foundation, SR Legacy and Survey (FNDDS) food that passes the rules (no baby food or formula, a food group, nothing industrial, energy, protein, fat and carbohydrate present and not negative; of foods with the same name the one with household portions is kept). Then 5,995 Branded Foods: 366 of the 397 widely sold products of tools/known-products.txt, and a sample spread over FDC's branded categories and the brands in each. Details: data/PROVENANCE.md and data/catalog-manifest.json (tools/build-catalog.cjs).

| Release | Published | FDC's own count | In the archive | Eligible | In our catalog | Archive SHA-256 |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `fdc-foundation-2026-10` (Foundation Foods) | 2026-10-29 | 424 | 424 | 364 | 282 | `c3158a5d1b758f56...` |
| `fdc-sr-legacy-2018-04` (SR Legacy) | 2018-04 | 7,793 | 7,793 | 7,402 | 7,389 | `b80817294b885053...` |
| `fdc-survey-2024-10` (Survey (FNDDS)) | 2024-10-31 | 5,432 | 5,432 | 5,203 | 5,104 | `5ccc25ec2777a898...` |
| `fdc-branded-2026-10` (Branded Foods) | 2026-10-29 | 2,010,212 | 2,010,212 | 180,856 | 5,995 | `8083c1ee3d64d34b...` |
| **Total** |  | 2,023,861 |  |  | 18,770 |  |

FDC's own counts were read from the releases and, for Foundation and SR Legacy, from the FDC API. The catalog holds 66.5% of Foundation Foods, 94.8% of SR Legacy, 94% of Survey (FNDDS), 0.3% of Branded Foods. The Branded release lists every version of a label: 2,010,212 records of 443,370 barcodes. How well the catalog answers what people look up is measured in `evidence/lookup/lookup.md`.

## Nutrients

The App carries 94 nutrients: every row of the nutrient tables in the Cronometer captures, under the same six headings. The table counts the catalog foods with a value for each, and the live diary entries whose food reports it. A nutrient a food does not report is shown as unknown and never counted as 0. Beta-Hydroxybutyrate, Phytate, Allulose have no value in any of the four USDA releases; their rows stay, and a custom food can carry them.

| Nutrient | Unit | Catalog foods | Share of 18,770 | Diary entries | Share of 8,557 |
| :--- | :--- | ---: | ---: | ---: | ---: |
| Energy | kcal | 18,770 | 100% | 8,557 | 100% |
| Alcohol | g | 10,146 | 54.1% | 5,266 | 61.5% |
| Ash | g | 7,673 | 40.9% | 7,890 | 92.2% |
| Beta-Hydroxybutyrate | g | 0 | 0% | 0 | 0% |
| Caffeine | mg | 9,975 | 53.1% | 5,250 | 61.4% |
| Oxalate | mg | 10 | 0.1% | 18 | 0.2% |
| Phytate | mg | 0 | 0% | 0 | 0% |
| Water | g | 12,777 | 68.1% | 7,891 | 92.2% |
| Carbs | g | 18,770 | 100% | 8,557 | 100% |
| Fiber | g | 17,332 | 92.3% | 7,158 | 83.7% |
| Insoluble Fiber | g | 41 | 0.2% | 79 | 0.9% |
| Soluble Fiber | g | 52 | 0.3% | 79 | 0.9% |
| Starch | g | 1,222 | 6.5% | 2,650 | 31% |
| Sugars | g | 16,563 | 88.2% | 6,921 | 80.9% |
| Allulose | g | 0 | 0% | 0 | 0% |
| Fructose | g | 1,796 | 9.6% | 4,910 | 57.4% |
| Galactose | g | 1,564 | 8.3% | 4,491 | 52.5% |
| Glucose | g | 1,791 | 9.5% | 4,910 | 57.4% |
| Lactose | g | 1,756 | 9.4% | 4,864 | 56.8% |
| Maltose | g | 1,762 | 9.4% | 4,910 | 57.4% |
| Sucrose | g | 1,782 | 9.5% | 4,885 | 57.1% |
| Added Sugars | g | 3,971 | 21.2% | 0 | 0% |
| Sugar Alcohol | g | 84 | 0.4% | 0 | 0% |
| Fat | g | 18,770 | 100% | 8,557 | 100% |
| Monounsaturated | g | 12,881 | 68.6% | 6,663 | 77.9% |
| Polyunsaturated | g | 12,868 | 68.6% | 6,575 | 76.8% |
| Omega-3 | g | 10,501 | 55.9% | 5,934 | 69.3% |
| ALA | g | 11,760 | 62.7% | 6,400 | 74.8% |
| DHA | g | 10,528 | 56.1% | 5,934 | 69.3% |
| EPA | g | 10,569 | 56.3% | 5,934 | 69.3% |
| Omega-6 | g | 11,110 | 59.2% | 6,187 | 72.3% |
| AA | g | 11,112 | 59.2% | 6,187 | 72.3% |
| LA | g | 11,865 | 63.2% | 6,599 | 77.1% |
| Saturated | g | 17,618 | 93.9% | 7,329 | 85.6% |
| Trans-Fats | g | 9,445 | 50.3% | 4,971 | 58.1% |
| Cholesterol | mg | 17,449 | 93% | 6,357 | 74.3% |
| Phytosterol | mg | 459 | 2.4% | 1,213 | 14.2% |
| Protein | g | 18,770 | 100% | 8,557 | 100% |
| Alanine | g | 5,004 | 26.7% | 5,657 | 66.1% |
| Arginine | g | 5,049 | 26.9% | 5,667 | 66.2% |
| Aspartic acid | g | 4,849 | 25.8% | 5,657 | 66.1% |
| Cystine | g | 4,912 | 26.2% | 5,657 | 66.1% |
| Glutamic acid | g | 5,006 | 26.7% | 5,657 | 66.1% |
| Glycine | g | 5,004 | 26.7% | 5,657 | 66.1% |
| Histidine | g | 5,065 | 27% | 5,667 | 66.2% |
| Hydroxyproline | g | 1,498 | 8% | 1,055 | 12.3% |
| Isoleucine | g | 5,073 | 27% | 5,667 | 66.2% |
| Leucine | g | 5,072 | 27% | 5,667 | 66.2% |
| Lysine | g | 5,086 | 27.1% | 5,667 | 66.2% |
| Methionine | g | 5,084 | 27.1% | 5,667 | 66.2% |
| Phenylalanine | g | 5,068 | 27% | 5,667 | 66.2% |
| Proline | g | 4,995 | 26.6% | 5,657 | 66.1% |
| Serine | g | 5,004 | 26.7% | 5,632 | 65.8% |
| Threonine | g | 5,069 | 27% | 5,667 | 66.2% |
| Tryptophan | g | 5,023 | 26.8% | 5,667 | 66.2% |
| Tyrosine | g | 5,027 | 26.8% | 5,657 | 66.1% |
| Valine | g | 5,072 | 27% | 5,667 | 66.2% |
| B1 (Thiamin) | mg | 12,585 | 67% | 7,070 | 82.6% |
| B2 (Riboflavin) | mg | 12,575 | 67% | 6,972 | 81.5% |
| B3 (Niacin) | mg | 12,631 | 67.3% | 7,070 | 82.6% |
| B5 (Pantothenic Acid) | mg | 6,214 | 33.1% | 6,054 | 70.7% |
| B6 (Pyridoxine) | mg | 12,380 | 66% | 7,267 | 84.9% |
| B12 (Cobalamin) | µg | 12,072 | 64.3% | 6,262 | 73.2% |
| Biotin | µg | 127 | 0.7% | 249 | 2.9% |
| Choline | mg | 9,388 | 50% | 6,092 | 71.2% |
| Folate | µg | 11,677 | 62.2% | 7,086 | 82.8% |
| Vitamin A | µg | 12,897 | 68.7% | 6,237 | 72.9% |
| Alpha-carotene | µg | 10,121 | 53.9% | 6,197 | 72.4% |
| Beta-carotene | µg | 10,206 | 54.4% | 5,974 | 69.8% |
| Beta-cryptoxanthin | µg | 10,110 | 53.9% | 6,197 | 72.4% |
| Lutein+Zeaxanthin | µg | 10,057 | 53.6% | 5,288 | 61.8% |
| Lycopene | µg | 10,081 | 53.7% | 6,145 | 71.8% |
| Retinol | µg | 11,544 | 61.5% | 6,186 | 72.3% |
| Vitamin C | mg | 13,677 | 72.9% | 6,220 | 72.7% |
| Vitamin D | µg | 14,177 | 75.5% | 6,046 | 70.7% |
| Vitamin E | mg | 10,356 | 55.2% | 6,306 | 73.7% |
| Beta Tocopherol | mg | 1,856 | 9.9% | 4,687 | 54.8% |
| Delta Tocopherol | mg | 1,838 | 9.8% | 4,685 | 54.8% |
| Gamma Tocopherol | mg | 1,854 | 9.9% | 4,687 | 54.8% |
| Vitamin K | µg | 9,883 | 52.7% | 5,810 | 67.9% |
| Calcium | mg | 17,852 | 95.1% | 7,715 | 90.2% |
| Chromium | µg | 23 | 0.1% | 0 | 0% |
| Copper | mg | 12,322 | 65.6% | 7,677 | 89.7% |
| Fluoride | µg | 458 | 2.4% | 1,747 | 20.4% |
| Iodine | µg | 65 | 0.3% | 737 | 8.6% |
| Iron | mg | 17,854 | 95.1% | 7,677 | 89.7% |
| Magnesium | mg | 12,561 | 66.9% | 7,677 | 89.7% |
| Manganese | mg | 6,620 | 35.3% | 7,463 | 87.2% |
| Molybdenum | µg | 66 | 0.4% | 70 | 0.8% |
| Phosphorus | mg | 12,591 | 67.1% | 7,677 | 89.7% |
| Potassium | mg | 16,887 | 90% | 7,758 | 90.7% |
| Selenium | µg | 11,745 | 62.6% | 6,458 | 75.5% |
| Sodium | mg | 18,665 | 99.4% | 8,343 | 97.5% |
| Zinc | mg | 12,528 | 66.7% | 7,677 | 89.7% |

## Representative days (as `morselog.diary.get` returns them)

**2026-11-16** - Cronometer comparison day (Mon): the 14 captured foods, in order. 14 entries, 1720.5 kcal, 458 mg sodium; day open.

- breakfast: 1 × cup · Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt; 1 × medium (7" to 7-7/8" long) · Bananas, raw; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.25 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D
- lunch: 150 g · Chicken, broilers or fryers, breast, meat only, cooked, roasted; 1 × cup · Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program); 2 × 0.5 cup, chopped · Broccoli, cooked, boiled, drained, without salt; 1 × tablespoon · Oil, olive, salad or cooking
- dinner: 150 g · Fish, salmon, Atlantic, wild, cooked, dry heat; 1 × medium (2" dia, 5" long, raw) · Sweet potato, cooked, baked in skin, flesh, without salt; 2 × cup · Spinach, raw
- snacks: 170 g · Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program); 28 g · Nuts, almonds; 1 × medium (3" dia) · Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)

**2026-11-18** - Clock day (Wed): breakfast only, logged before 09:00. 6 entries, 515.8 kcal, 508 mg sodium; day open.

- breakfast: 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × slice · Bread, whole-wheat, prepared from recipe, toasted; 1 × cup · Spinach, raw; 120 g · Blueberries, raw; 2 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.25 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D

**2026-10-15** - Cardiology visit: the professional 1,500 mg sodium cap starts. 19 entries, 1790.8 kcal, 959 mg sodium; day completed; note: "Cardiology appointment. Sodium cap 1,500 mg from today. Need to read labels.".

- breakfast: 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 1 × slice · Bread, whole-wheat, prepared from recipe, toasted; 1 × cup · Spinach, raw; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.25 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D
- lunch: 90 g · Lettuce, romaine, green, raw; 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × 5 tomatoes · Tomatoes, grape, raw; 60 g · Cucumber, with peel, raw; 25 g · Cheese, feta, whole milk, crumbled; 65 g · Avocado, Hass, peeled, raw; 1 × tablespoon · Oil, olive, salad or cooking
- dinner: 2 × thigh, bone and skin removed · Chicken, broilers or fryers, thigh, meat only, cooked, stewed; 1 × potato (2-1/2" dia, sphere) · Potatoes, boiled, cooked in skin, flesh, without salt; 200 g · Cabbage, bok choy, raw; 2 × serving (5 fl oz) · Alcoholic Beverage, wine, table, red, Pinot Noir
- snacks: 1 × bar · Protein Bar (homemade); 1 × medium · Apples, raw, fuji, with skin (Includes foods for USDA's Food Distribution Program); 1 × cup (8 fl oz) · Beverages, tea, herb, other than chamomile, brewed

**2025-11-27** - Thanksgiving. 13 entries, 1883.8 kcal, 2,529 mg sodium; day open; note: "Thanksgiving at Aunt May's. Not counting the second slice of pie.".

- breakfast: 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 1 × medium (7" to 7-7/8" long) · Bananas, raw
- lunch: 1 × container · Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program); 1 × medium (3" dia) · Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)
- dinner: 130 g · Turkey, whole, dark meat, cooked, roasted; 1 × cup · Grandma's Cornbread Stuffing; 0.75 × cup · Potatoes, mashed, home-prepared, whole milk and butter added; 4 × tbsp · Gravy, turkey, canned, ready-to-serve; 2 × slice (1/2" thick, approx 8 slices per can) · Cranberry sauce, canned, sweetened; 0.5 × cup · Beans, snap, green, canned, regular pack, drained solids; 1 × piece (2-1/2" x 2" dia) · Sweet potato, cooked, candied, home-prepared; 1 × serving (5 fl oz) · Alcoholic Beverage, wine, table, red, Pinot Noir
- snacks: 1 × slice (1/8 pie) · Pumpkin Pie (homemade)

**2026-05-20** - Boston trip (sparse logging, -04:00 timestamps). 5 entries, 1027.5 kcal, 1,519 mg sodium; day open; note: "Lobster roll by the harbor. Worth it.".

- breakfast: 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × slice · Bread, whole-wheat, prepared from recipe, toasted; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water
- dinner: 1 × roll · Lobster Roll (restaurant); 1 × can · Lager Beer, 12 oz Can

**2025-03-12** - An ordinary weekday. 17 entries, 1526.8 kcal, 2,047 mg sodium; day open.

- breakfast: 1 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × slice · Bread, whole-wheat, prepared from recipe, toasted; 50 g · Avocado, Hass, peeled, raw; 1 × each, 2-7/8" dia · Oranges, raw, navels; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.5 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D
- lunch: 60 g · Lettuce, romaine, green, raw; 1 × can, drained solids · Fish, tuna, light, canned in water, drained solids; 0.5 × cup · Tomatoes, grape, raw; 75 g · Cucumber, with peel, raw; 25 g · Cheese, feta, whole milk, crumbled; 1 × tablespoon · Oil, olive, salad or cooking
- dinner: 2 × cup spaghetti not packed · Pasta, cooked, unenriched, with added salt; 1 × serving 1/2 cup · Sauce, pasta, spaghetti/marinara, ready-to-serve; 2 × tbsp · Cheese, parmesan, grated
- snacks: 100 g · Mandarin, seedless, peeled, raw; 0.5 × oz (approx 60 pcs) · Candies, semisweet chocolate, made with butter

## Commands

```sh
cd apps/morselog
node tools/generate-seeds.cjs --seed default --check
node tools/lookup-sample.cjs --check
node tools/coverage.cjs --check
node tools/load-seed.cjs --seed seeds/default.json --run demo --state-dir ../../.state
node tools/real-data.cjs --check
```

The loader prints Core's `loaded` count, the stored-snapshot hash check and an Agent read of the comparison day; then `node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run demo --state-dir .state` (from the repository root) shows the loaded history in the Web Host.
