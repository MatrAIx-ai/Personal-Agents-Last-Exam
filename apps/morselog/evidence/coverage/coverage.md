# Morselog default seed: coverage

Written by `tools/coverage.cjs` (do not edit by hand). Every number below was counted through the App's Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file.

## Seed and count

| Item | Value |
| :--- | :--- |
| Seed file | `apps/morselog/seeds/default.json` |
| Bytes / SHA-256 | 1,703,505 / `b4babc28b22916c4ab55e282aaf657ed8a3673fd14603837a2ead18007067af4` |
| Clock (`virtual_now`) | 2026-11-18T09:00:00-08:00 |
| Time zone (all local dates) | America/Los_Angeles |
| Report window | 2025-01-01 to 2026-12-31 (history runs 2025-01-01 to 2026-11-18, 687 days) |
| Core `env.load_seed` `loaded` | 9,450 objects = 9,450 seed records (profile and counters are not records); stored snapshot equals the seed: true |
| Provenance bundle | `morselog-default` (contribution/dataset.json scoped to the seed), Core automated check: pass |
| Agent reads | 8 windows of at most 92 days each for `diary.range` and `biometrics.list`, plus `recipes.list`, `foods.search`, `foods.get`, `targets.history`, `diary.get` |

Cross-checks (Agent view against the seed file):

- pass: diary.range covers every date of the window
- pass: live entries per date (diary.range)
- pass: day status per date (diary.range)
- pass: dates with a note (diary.range)
- pass: readings by id (biometrics.list)
- pass: readings by kind (biometrics.list)
- pass: recipes incl. archived (recipes.list)
- pass: active recipes (recipes.list, foods.search scope recipes)
- pass: custom foods: active (foods.search) + archived (foods.get)
- pass: target versions (targets.history)
- pass: catalog foods (foods.search scope catalog)
- pass: Core's env.load_seed `loaded` = App objects = seed records
- pass: stored snapshot equals the seed
- pass: comparison day 2026-11-16 (diary.get): 14 entries, capture order

## Headline

- 8,675 diary entries (8,557 live, 118 deleted, 425 edited; 572 history rows) on 621 of 687 days (90.4% logged; 66 unlogged days, 9.6%).
- Live entries pin 2,681 Foundation and 4,626 SR Legacy catalog foods (121 distinct), 625 custom foods and 625 recipes.
- 146 day records (51 open, 90 completed, 5 reopened; 62 notes), 40 custom foods (53 versions), 25 recipes (35 versions), 9 target versions (8 self, 1 professional), 555 readings (306 weight, 226 blood pressure, 23 glucose; 513 from a device).
- Exercise, grants, proposals, notices and catalog corrections: 0 (later milestones; v1 does not implement them).
- Distinct local dates over all dated records (deduplicated across kinds): 654, from 2025-01-02 to 2026-11-30.

## Record kinds: real, mixed and synthetic

Labels follow `evidence/data/labels.json` (the env-real-data format; see `evidence/data/record-kinds.md`). Every person record is synthetic. The food catalog is real FoodData Central data shipped as package data; it is not part of the seed, so Core's `loaded` does not count it.

| Kind | Where | Records | Real | Mixed | Synthetic | By source | Date field |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- |
| `catalog_foods` | package data (data/catalog.json), not in the seed | 1,500 | 1,500 | 0 | 0 | `fdc-foundation-2026-10` 359, `fdc-sr-legacy-2018-04` 1,141 | no (FDC release dates 2026-10-29 and 2018-04; downloaded 2026-12-18T05:32:00Z and 2026-12-18T05:31:00Z) |
| `profile` | seed | 1 | 0 | 0 | 1 | `seed-generator` 1 | no |
| `days` | seed | 146 | 0 | 0 | 146 | `seed-generator` 146 | date |
| `entries` | seed | 8,675 | 0 | 0 | 8,675 | `seed-generator` 8,675 | date |
| `custom_foods` | seed | 40 | 0 | 0 | 40 | `seed-generator` 40 | versions[].created_at |
| `recipes` | seed | 25 | 0 | 25 | 0 | `seed-generator` 25 | versions[].created_at |
| `target_versions` | seed | 9 | 0 | 0 | 9 | `seed-generator` 9 | effective_from |
| `biometrics` | seed | 555 | 0 | 0 | 555 | `seed-generator` 555 | taken_at (local date) |
| `catalog_corrections` | seed | 0 | 0 | 0 | 0 | - | - |
| `exercise` | seed | 0 | 0 | 0 | 0 | - | - |
| `grants` | seed | 0 | 0 | 0 | 0 | - | - |
| `proposals` | seed | 0 | 0 | 0 | 0 | - | - |
| `notices` | seed | 0 | 0 | 0 | 0 | - | - |

Recipes are counted as mixed in the proposal's sense: all 173 ingredient rows pin real foods (96 fdc-sr-legacy-2018-04, 75 fdc-foundation-2026-10, 2 custom-food; 64 distinct catalog foods; the custom-food rows are her Homemade Granola), while the composition, servings and names are generated. The env-real-data checker requires private records to be labelled synthetic, so `labels.json` says synthetic with that reason.

## By month (local dates, America/Los_Angeles)

Records are dated by their own field: entries and days by `date`, readings by the local date of `taken_at`, target versions by `effective_from`, custom-food and recipe versions by the local date of `created_at`. "Mixed" = recipe versions; every other seed record is synthetic. The food columns split live entries by the source of the food they pin.

| Month | Entries (live) | Days | Readings | Targets | Custom versions | Recipe versions | Synthetic | Mixed | Distinct dates | Logged dates | Foundation refs | SR Legacy refs | Custom refs | Recipe refs |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 496 (491) | 2 | 20 | 1 | 4 | 0 | 523 | 0 | 30 | 30 | 162 | 318 | 11 | 0 |
| 2025-02 | 404 (397) | 3 | 8 | 0 | 3 | 1 | 418 | 1 | 27 | 27 | 142 | 232 | 21 | 2 |
| 2025-03 | 457 (453) | 4 | 10 | 1 | 3 | 3 | 475 | 3 | 31 | 30 | 159 | 258 | 23 | 13 |
| 2025-04 | 417 (413) | 1 | 12 | 0 | 3 | 2 | 433 | 2 | 28 | 28 | 140 | 232 | 26 | 15 |
| 2025-05 | 428 (422) | 4 | 18 | 0 | 4 | 2 | 454 | 2 | 30 | 29 | 142 | 233 | 24 | 23 |
| 2025-06 | 428 (420) | 4 | 10 | 1 | 1 | 2 | 444 | 2 | 29 | 29 | 138 | 234 | 27 | 21 |
| 2025-07 | 403 (402) | 6 | 12 | 0 | 2 | 2 | 423 | 2 | 29 | 28 | 113 | 243 | 26 | 20 |
| 2025-08 | 254 (251) | 7 | 7 | 0 | 2 | 2 | 270 | 2 | 24 | 23 | 71 | 133 | 25 | 22 |
| 2025-09 | 420 (414) | 5 | 24 | 1 | 2 | 3 | 452 | 3 | 28 | 28 | 140 | 221 | 29 | 24 |
| 2025-10 | 336 (330) | 10 | 33 | 0 | 1 | 2 | 380 | 2 | 29 | 26 | 93 | 179 | 32 | 26 |
| 2025-11 | 407 (400) | 3 | 40 | 0 | 4 | 2 | 454 | 2 | 30 | 29 | 110 | 226 | 34 | 30 |
| 2025-12 | 363 (358) | 3 | 21 | 0 | 3 | 1 | 390 | 1 | 27 | 26 | 118 | 177 | 34 | 29 |
| 2026-01 | 375 (365) | 3 | 34 | 1 | 3 | 2 | 416 | 2 | 31 | 27 | 103 | 195 | 22 | 45 |
| 2026-02 | 356 (352) | 7 | 36 | 0 | 3 | 1 | 402 | 1 | 28 | 26 | 105 | 186 | 25 | 36 |
| 2026-03 | 353 (347) | 6 | 33 | 1 | 1 | 2 | 394 | 2 | 31 | 27 | 118 | 169 | 32 | 28 |
| 2026-04 | 345 (341) | 10 | 29 | 0 | 1 | 0 | 385 | 0 | 29 | 25 | 102 | 183 | 30 | 26 |
| 2026-05 | 293 (289) | 12 | 22 | 0 | 2 | 0 | 329 | 0 | 28 | 26 | 78 | 156 | 30 | 25 |
| 2026-06 | 331 (326) | 5 | 32 | 0 | 1 | 1 | 369 | 1 | 28 | 26 | 95 | 148 | 34 | 49 |
| 2026-07 | 383 (376) | 9 | 30 | 0 | 0 | 0 | 422 | 0 | 29 | 26 | 136 | 179 | 29 | 32 |
| 2026-08 | 404 (399) | 2 | 26 | 0 | 0 | 0 | 432 | 0 | 30 | 29 | 125 | 197 | 22 | 55 |
| 2026-09 | 342 (339) | 7 | 29 | 0 | 0 | 0 | 378 | 0 | 28 | 27 | 99 | 172 | 28 | 40 |
| 2026-10 | 433 (430) | 19 | 43 | 1 | 6 | 4 | 502 | 4 | 31 | 31 | 120 | 227 | 43 | 40 |
| 2026-11 | 247 (242) | 14 | 26 | 2 | 4 | 3 | 293 | 3 | 19 | 18 | 72 | 128 | 18 | 24 |
| 2026-12 | 0 (0) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Total** | 8,675 (8,557) | 146 | 555 | 9 | 53 | 35 | 9,438 | 35 | 654 (dedup.) | 621 | 2,681 | 4,626 | 625 | 625 |

The month table counts custom-food and recipe versions (53 and 35), so its synthetic plus mixed total (9,473) exceeds the 9,450 records by the 23 later versions; the profile (1 record, synthetic) has no date.

## Dates per kind

| Kind | Records | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | :--- | :--- |
| `days` | 146 | 146 | 2025-01-02 | 2026-11-17 |
| `entries` | 8,675 | 621 | 2025-01-02 | 2026-11-18 |
| `custom_food_versions` | 53 | 50 | 2025-01-06 | 2026-11-13 |
| `recipe_versions` | 35 | 34 | 2025-02-16 | 2026-11-14 |
| `target_versions` | 9 | 9 | 2025-01-02 | 2026-11-30 |
| `biometrics` | 555 | 420 | 2025-01-02 | 2026-11-18 |
| **All (deduplicated)** |  | 654 | 2025-01-02 | 2026-11-30 |

The only date after the clock is `tv-0009 effective 2026-11-30` (entered 2026-11-17, takes effect later).

## Gaps

- After the clock: 2026-11-19..2026-12-31 (43 days after the clock 2026-11-18T09:00:00-08:00, empty by design; only tv-0009 has an effective date there).
- Unlogged days before the clock (66): 2025-01-01, 2025-02-09, 2025-03-02, 2025-04-17, 2025-04-22, 2025-05-24, 2025-05-30, 2025-06-07, 2025-07-03, 2025-07-05, 2025-07-30, 2025-08-05, 2025-08-10..2025-08-11, 2025-08-13, 2025-08-16, 2025-08-20..2025-08-21, 2025-08-31, 2025-09-11, 2025-09-24, 2025-10-05, 2025-10-10..2025-10-11, 2025-10-25, 2025-10-27, 2025-11-06, 2025-12-21..2025-12-22, 2025-12-28..2025-12-30, 2026-01-01..2026-01-02, 2026-01-26, 2026-01-29, 2026-02-03, 2026-02-09, 2026-03-09, 2026-03-13, 2026-03-17, 2026-03-22, 2026-04-01, 2026-04-09, 2026-04-18, 2026-04-20, 2026-04-25, 2026-05-01..2026-05-02, 2026-05-08..2026-05-09, 2026-05-17, 2026-06-13, 2026-06-15, 2026-06-25, 2026-06-27, 2026-07-02, 2026-07-05, 2026-07-07, 2026-07-19, 2026-07-22, 2026-08-15..2026-08-16, 2026-09-07, 2026-09-09, 2026-09-11.
- Sparse by design: 2025-08-09..2025-08-17 Honolulu trip (-10:00), part-logged; 2026-05-16..2026-05-23 Boston trip (-04:00), part-logged; 2025-12-20..2026-01-04 winter holidays, lower logging.
- 2026-11-18 holds breakfast only (logged before 09:00).

## The food catalog sample (FoodData Central)

`data/catalog.json`: 1,500 foods, 1,002,102 bytes, SHA-256 `8bb1b064a9fccca659505c3033eb255f58f797b2c7f1f2d4c9222f21ec8f0e9f`. All eligible Foundation Foods, then the must-include SR Legacy foods (the Cronometer diary foods, recipe ingredients and "apple" results), then a stratified SR Legacy sample by FDC food group (largest-remainder quotas in proportion to each group's eligible pool, mulberry32 seed 20261218) up to 1500 foods. Exclusions before the draw: Fast Foods, Restaurant Foods and Baby Foods groups, brand names, "industrial" items, negative or missing energy/protein/fat/carbohydrate, duplicate names (Foundation wins). Branded, Survey (FNDDS) and Experimental Foods were not downloaded. Details: data/PROVENANCE.md and data/catalog-manifest.json (tools/build-catalog.cjs).

| Release | Published | FDC's own count | In the archive | Eligible | In our catalog | Archive SHA-256 |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `fdc-foundation-2026-10` (Foundation Foods) | 2026-10-29 | 424 | 424 | 360 | 359 | `c3158a5d1b758f56...` |
| `fdc-sr-legacy-2018-04` (SR Legacy) | 2018-04 | 7,793 | 7,793 | 6,301 | 1,141 | `b80817294b885053...` |
| **Total** |  | 8,217 |  |  | 1,500 |  |

FDC's own counts: Foundation Foods 424 (foundation_food.csv and the FDC API `totalHits`), SR Legacy 7,793 (its documentation and `totalHits`), both read 2026-12-18 (UTC). Our catalog holds 84.7% of Foundation Foods and 14.6% of SR Legacy.

## Representative days (as `morselog.diary.get` returns them)

**2026-11-16** - Cronometer comparison day (Mon): the 14 captured foods, in order. 14 entries, 1720.5 kcal, 458 mg sodium; day open.

- breakfast: 1 × cup · Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt; 1 × medium (7" to 7-7/8" long) · Bananas, raw; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.25 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D
- lunch: 150 g · Chicken, broilers or fryers, breast, meat only, cooked, roasted; 1 × cup · Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program); 2 × 0.5 cup, chopped · Broccoli, cooked, boiled, drained, without salt; 1 × tablespoon · Oil, olive, salad or cooking
- dinner: 150 g · Fish, salmon, Atlantic, wild, cooked, dry heat; 1 × medium (2" dia, 5" long, raw) · Sweet potato, cooked, baked in skin, flesh, without salt; 2 × cup · Spinach, raw
- snacks: 170 g · Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program); 28 g · Nuts, almonds; 1 × medium (3" dia) · Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)

**2026-11-18** - Clock day (Wed): breakfast only, logged before 09:00. 6 entries, 524 kcal, 507 mg sodium; day open.

- breakfast: 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × slice · Bread, whole-wheat, prepared from recipe, toasted; 1 × cup · Spinach, raw; 120 g · Blueberries, raw; 2 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.25 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D

**2026-10-15** - Cardiology visit: the professional 1,500 mg sodium cap starts. 19 entries, 1791.3 kcal, 959 mg sodium; day completed; note: "Cardiology appointment. Sodium cap 1,500 mg from today. Need to read labels.".

- breakfast: 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 1 × slice · Bread, whole-wheat, prepared from recipe, toasted; 1 × cup · Spinach, raw; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.25 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D
- lunch: 90 g · Lettuce, romaine, green, raw; 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × 5 tomatoes · Tomatoes, grape, raw; 60 g · Cucumber, with peel, raw; 25 g · Cheese, feta, whole milk, crumbled; 65 g · Avocado, Hass, peeled, raw; 1 × tablespoon · Oil, olive, salad or cooking
- dinner: 2 × thigh, bone and skin removed · Chicken, broilers or fryers, thigh, meat only, cooked, stewed; 1 × potato (2-1/2" dia, sphere) · Potatoes, boiled, cooked in skin, flesh, without salt; 200 g · Cabbage, bok choy, raw; 2 × serving (5 fl oz) · Alcoholic Beverage, wine, table, red, Pinot Noir
- snacks: 1 × bar · Protein Bar (homemade); 1 × medium · Apples, raw, fuji, with skin (Includes foods for USDA's Food Distribution Program); 1 × cup (8 fl oz) · Beverages, tea, herb, other than chamomile, brewed

**2025-11-27** - Thanksgiving. 13 entries, 1883.2 kcal, 2,530 mg sodium; day open; note: "Thanksgiving at Aunt May's. Not counting the second slice of pie.".

- breakfast: 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 1 × medium (7" to 7-7/8" long) · Bananas, raw
- lunch: 1 × container · Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program); 1 × medium (3" dia) · Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)
- dinner: 130 g · Turkey, whole, dark meat, cooked, roasted; 1 × cup · Grandma's Cornbread Stuffing; 0.75 × cup · Potatoes, mashed, home-prepared, whole milk and butter added; 4 × tbsp · Gravy, turkey, canned, ready-to-serve; 2 × slice (1/2" thick, approx 8 slices per can) · Cranberry sauce, canned, sweetened; 0.5 × cup, drained · Beans, snap, green, canned, regular pack, drained solids; 1 × piece (2-1/2" x 2" dia) · Sweet potato, cooked, candied, home-prepared; 1 × serving (5 fl oz) · Alcoholic Beverage, wine, table, red, Pinot Noir
- snacks: 1 × slice (1/8 pie) · Pumpkin Pie (homemade)

**2026-05-20** - Boston trip (sparse logging, -04:00 timestamps). 5 entries, 1027.5 kcal, 1,519 mg sodium; day open; note: "Lobster roll by the harbor. Worth it.".

- breakfast: 2 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × slice · Bread, whole-wheat, prepared from recipe, toasted; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water
- dinner: 1 × roll · Lobster Roll (restaurant); 1 × can · Lager Beer, 12 oz Can

**2025-03-12** - An ordinary weekday. 17 entries, 1544.2 kcal, 2,121 mg sodium; day open.

- breakfast: 1 × egg, whole without shell · Eggs, Grade A, Large, egg whole; 2 × slice · Bread, whole-wheat, prepared from recipe, toasted; 50 g · Avocado, Hass, peeled, raw; 1 × each, 2-7/8" dia · Oranges, raw, navels; 1 × cup (8 fl oz) · Beverages, coffee, brewed, prepared with tap water; 0.5 × cup · Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D
- lunch: 60 g · Lettuce, romaine, green, raw; 1 × can, drained solids · Fish, tuna, light, canned in water, drained solids; 0.5 × cup · Tomatoes, grape, raw; 75 g · Cucumber, with peel, raw; 25 g · Cheese, feta, whole milk, crumbled; 1 × tablespoon · Oil, olive, salad or cooking
- dinner: 2 × cup spaghetti not packed · Pasta, cooked, unenriched, with added salt; 1 × serving, 1/2 cup · Sauce, pasta, spaghetti/marinara, ready-to-serve; 2 × tbsp · Cheese, parmesan, grated
- snacks: 100 g · Mandarin, seedless, peeled, raw; 0.5 × oz (approx 60 pcs) · Candies, semisweet chocolate, made with butter

## Commands

```sh
cd apps/morselog
node tools/generate-seeds.cjs --seed default --check
node tools/coverage.cjs --check
node tools/load-seed.cjs --seed seeds/default.json --run demo --state-dir ../../.state --registry registry.json
node tools/real-data.cjs --check
```

The loader prints Core's `loaded` count, the stored-snapshot hash check and an Agent read of the comparison day; then `node runtime/web/server.cjs --app morselog --registry apps/morselog/registry.json --run demo --state-dir .state` (from the repository root) shows the loaded history in the Web Host.
