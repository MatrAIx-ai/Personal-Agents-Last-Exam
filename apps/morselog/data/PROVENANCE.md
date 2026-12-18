# Morselog package data: provenance

Every file in `data/` comes from public U.S. government sources or from the approved proposal. Nothing comes
from Cronometer. The Cronometer captures were used only to choose which foods must be in the catalog: the
14 diary foods, the recipe ingredients and an "apple" search. Raw downloads are kept outside the repository in
`/workplace/yunzhewa/pale-contribute/raw/` (git-ignored): `fdc/`, `ods/` and `dga/`. All dates are 2026-12-18
UTC unless stated.

| File | What it is | Built by |
| :--- | :--- | :--- |
| `catalog.json` | 1,500 generic foods: nutrients per 100 g, household portions, FDC IDs | `tools/build-catalog.cjs` |
| `nutrients.json` | The 34-nutrient registry (IDs, units, groups, FDC nutrient IDs) | `tools/build-catalog.cjs` |
| `catalog-manifest.json` | Counts, exclusions, strata and must-include foods behind the catalog | `tools/build-catalog.cjs` |
| `dri.json` | Default targets (minimums, maximums, percent ranges, energy, protein per kg) | `tools/build-dri.cjs` |
| `dri-sources.json` | Hand transcription of the DGA and ODS tables, with page and table references | by hand, checked by `tools/build-dri.cjs --raw` |
| `plausibility.json` | Bounds for biometric readings and exercise, copied from the proposal | by hand |
| `NOTICE-fdc.md`, `NOTICE-dga.md` | Attribution that the sources ask for | by hand |

Rebuild and check, from `apps/morselog/` (Node 18+, no npm packages; `--raw` for DRI also needs Poppler's
`pdftotext`):

```sh
node tools/build-catalog.cjs --raw /workplace/yunzhewa/pale-contribute/raw/fdc          # build + check
node tools/build-catalog.cjs --check --raw /workplace/yunzhewa/pale-contribute/raw/fdc  # rebuild in memory, require identical bytes
node tools/build-catalog.cjs --check                                                    # check the committed files only
node tools/build-dri.cjs --raw /workplace/yunzhewa/pale-contribute/raw                  # verify the transcription, build + check
node tools/build-dri.cjs --check [--raw /workplace/yunzhewa/pale-contribute/raw]       # rebuild in memory, require identical bytes
```

## 1. Food catalog: USDA FoodData Central (FDC)

### Sources

| Release ID | Dataset | Release | URL | Retrieved (UTC) | Bytes | SHA-256 |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `fdc-foundation-2026-10` | Foundation Foods | "October 2026 v2 (CSV)", files dated 2026-10-29; "An issue with the CSV download was corrected on 11/19/2026" (server Last-Modified Thu, 19 Nov 2026 14:27:08 GMT) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-10-29.zip | 2026-12-18 05:32 | 4,209,875 | `c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a` |
| `fdc-sr-legacy-2018-04` | SR Legacy | April 2018, final release (server Last-Modified 25 Oct 2023) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip | 2026-12-18 05:31 | 6,074,592 | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` |

The first request for the Foundation archive returned a stale cached copy of the uncorrected file (1,127,612
bytes, Last-Modified 28 Oct 2026, SHA-256 `e396b1ff…ed817`, without `food.csv`, `food_nutrient.csv` or
`food_portion.csv`). It was deleted and fetched again with `Cache-Control: no-cache`, which returned the
corrected v2 file above. Branded Foods, Survey (FNDDS) and Experimental Foods were not downloaded.

Supporting pages saved in `raw/fdc/pages/` (all retrieved 2026-12-18; `robots.txt` is `User-agent: *` /
`Disallow:` with nothing disallowed):

| File | URL | SHA-256 |
| :--- | :--- | :--- |
| `download-datasets-2026-12-18.html` | https://fdc.nal.usda.gov/download-datasets | `843a987a8324dbbae380a25312a4cd4fe2353805275428af771db9b12b7140c1` |
| `api-guide-2026-12-18.html` (licence clause) | https://fdc.nal.usda.gov/api-guide | `40d7571f4643194e789f9dd3f3f5ec2c28b83f1a15cb9b5520b34c27903084da` |
| `foundation-foods-documentation-2026-12-18.html` | https://fdc.nal.usda.gov/Foundation_Foods_Documentation | `76183f2330e3f3c06519b249744c39cf868ad434ea31f0b517f8e628ceb4356f` |
| `data-documentation-2026-12-18.html` | https://fdc.nal.usda.gov/data-documentation | `bc18de3b1aefdb26382359b5eb95f4ce8f37fac8df9e9d581435082c5c25bc7c` |
| `inventory-update-log-2026-12-18.html` | https://fdc.nal.usda.gov/inventory-update-log | `3ae2076934ee786229293b9ec1a89ad31e0f80f6fec221679bf00ab641b74795` |
| `SR-Legacy_Doc-2026-12-18.pdf` | https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR-Legacy/SR-Legacy_Doc.pdf | `fdc33442adb5707d448676e92b54f9adeaad63b6df267b683b5fe728307391cf` |
| `api-search-foundation-2026-12-18.json` (`totalHits` 424) | https://api.nal.usda.gov/fdc/v1/foods/search, dataType Foundation, public `DEMO_KEY` | `006c7c4ec023ca0af2e985cf3dc809f91289362de8762d512cd151a9489dd999` |
| `api-search-sr-legacy-2026-12-18.json` (`totalHits` 7,793) | same, dataType SR Legacy | `ed54cd8d6ab57b84751a2851039b8867e2a94b6fcca7b2ca23038c752a39d391` |
| `api-search-apple-2026-12-18.json` (`totalHits` 95) | same, query "apple", Foundation and SR Legacy | `18e64a94d2277f9a3d1d64673a5311e65bca0ceeefe015231683f37ccb5f59cb` |
| `robots-2026-12-18.txt` | https://fdc.nal.usda.gov/robots.txt | `e5c4b84484ee4216e9373be99380320c25dd94805f99f0a805846f087636553f` |

**Licence** (FDC API Guide, https://fdc.nal.usda.gov/api-guide, saved 2026-12-18): "USDA FoodData Central data
are in the public domain and they are not copyrighted. They are published under CC0 1.0 Universal (CC0 1.0) No
permission is needed for their use, but we request that users list FoodData Central as the source of the data,
and when possible, notify us of the product that uses the data so we may better track how FDC is being used in
the public domain." The requested citation is in `NOTICE-fdc.md`. (Notifying FDC is left to the maintainer; no
message was sent.)

**FDC's own totals:** Foundation Foods lists 424 foods (`foundation_food.csv` and the API's `totalHits`,
2026-12-18; the release's `food.csv` also has sub-sample and older rows that are not current Foundation foods).
SR Legacy has 7,793 foods (its documentation, "Version Current: April 2018", and the API's `totalHits`).

### Selection rule

`tools/build-catalog.cjs` reads the two archives directly (after checking their SHA-256), with Node built-ins
only and a fixed seed, so the same bytes always give the same catalog.

1. Every Foundation food that passes the rules below. Then the must-include SR Legacy foods. Then a sample of
   SR Legacy, stratified by FDC food group, up to 1,500 foods in total. The quota is split across the groups by
   largest remainder, in proportion to each group's eligible pool. The must-include foods count in their group
   first. The draw uses mulberry32 with seed 20261218.
2. Rules for both releases, in this order (a food is counted under the first rule it fails):
   - **Excluded group:** Fast Foods, Restaurant Foods and Baby Foods. Branded Foods are never read.
   - **Unmapped group:** a food group not in the category table.
   - **Brand name:** an all-caps token of three or more letters other than USDA, NFS, BBQ or NLEA, or one of 54
     listed mixed-case brand names.
   - **Industrial:** "industrial" in the name.
   - **Negative macro:** energy, protein, fat or carbohydrate below 0. Ten Foundation raw meats and fish have a
     negative carbohydrate "by difference".
   - **Missing macro:** energy, protein, fat or carbohydrate absent.
   - **Duplicate name:** names are compared case- and space-insensitively. Foundation wins over SR, and a
     must-include food wins over the sample.
3. Nutrients are per 100 g, rounded to 4 significant digits. A value FDC does not report stays absent, never 0.
   Where the registry lists two FDC nutrient IDs, the first available is used. Energy is 1008 (kcal), else
   2047, else 2048 (Atwater). Folate DFE is 1190, else total folate 1177. Sugars are 2000, else 1063. Folate
   is left absent for enriched or fortified foods that have no 1190 value, because their total folate would
   understate DFE. All 34 registry nutrient IDs and units were checked against both releases' `nutrient.csv`.
4. Portions come from `food_portion.csv`, as "amount unit, modifier", with the gram weight FDC gives. Rows
   are dropped when they have no grams, no amount, a mass-only label (such as "1 oz"), a brand name or a
   duplicate label.
5. Categories: 22 Morselog categories mapped from FDC food groups (`food_category.csv`). Each icon key equals
   its category ID.

<!-- catalog-stats:start (written by tools/build-catalog.cjs) -->
| Release | FDC's own count | In the archive | Eligible (before the duplicate-name rule) | In the catalog |
| :--- | ---: | ---: | ---: | ---: |
| Foundation Foods (`fdc-foundation-2026-10`) | 424 | 424 | 360 | 359 |
| SR Legacy (`fdc-sr-legacy-2018-04`) | 7,793 | 7,793 | 6,301 | 1,141 |
| **Total** | | | | **1,500** |

Foods removed, by rule (a food is counted under the first rule it fails):

| Rule | Foundation | SR Legacy |
| :--- | ---: | ---: |
| brand name | 0 | 680 |
| duplicate name | 1 | 85 |
| excluded food group | 4 | 766 |
| industrial item | 0 | 46 |
| missing energy, protein, fat or carbohydrate | 50 | 0 |
| negative carbs value | 10 | 0 |
| not drawn in the stratified sample | 0 | 5075 |

SR Legacy strata (quota 1,141 = 1500 − 359 Foundation foods; mulberry32 seed 20261218):

| FDC food group | Eligible | Must-include | Selected |
| :--- | ---: | ---: | ---: |
| American Indian/Alaska Native Foods | 165 | 0 | 30 |
| Baked Products | 448 | 2 | 82 |
| Beef Products | 946 | 0 | 174 |
| Beverages | 265 | 1 | 49 |
| Breakfast Cereals | 28 | 2 | 5 |
| Cereal Grains and Pasta | 162 | 1 | 30 |
| Dairy and Egg Products | 240 | 1 | 44 |
| Fats and Oils | 167 | 3 | 31 |
| Finfish and Shellfish Products | 263 | 1 | 48 |
| Fruits and Fruit Juices | 329 | 16 | 60 |
| Lamb, Veal, and Game Products | 464 | 0 | 85 |
| Legumes and Legume Products | 237 | 2 | 44 |
| Meals, Entrees, and Side Dishes | 72 | 0 | 13 |
| Nut and Seed Products | 130 | 2 | 24 |
| Pork Products | 329 | 0 | 60 |
| Poultry Products | 381 | 2 | 70 |
| Sausages and Luncheon Meats | 149 | 0 | 27 |
| Snacks | 135 | 0 | 25 |
| Soups, Sauces, and Gravies | 217 | 1 | 40 |
| Spices and Herbs | 62 | 0 | 11 |
| Sweets | 242 | 4 | 45 |
| Vegetables and Vegetable Products | 785 | 7 | 144 |

Catalog by category:

| Category | FDC food groups | Foundation | SR Legacy | Total |
| :--- | :--- | ---: | ---: | ---: |
| American Indian and Alaska Native Foods (`native-foods`) | American Indian/Alaska Native Foods | 0 | 30 | 30 |
| Baked Goods (`baked-goods`) | Baked Products | 6 | 82 | 88 |
| Beef (`beef`) | Beef Products | 15 | 174 | 189 |
| Beverages (`beverages`) | Beverages; Alcoholic Beverages | 3 | 49 | 52 |
| Breakfast Cereals (`cereals`) | Breakfast Cereals | 0 | 5 | 5 |
| Dairy and Eggs (`dairy-eggs`) | Dairy and Egg Products | 41 | 44 | 85 |
| Fats and Oils (`fats-oils`) | Fats and Oils | 2 | 31 | 33 |
| Fish and Seafood (`fish-seafood`) | Finfish and Shellfish Products | 22 | 48 | 70 |
| Fruits (`fruits`) | Fruits and Fruit Juices | 44 | 60 | 104 |
| Grains and Pasta (`grains-pasta`) | Cereal Grains and Pasta | 72 | 30 | 102 |
| Lamb, Veal and Game (`lamb-veal-game`) | Lamb, Veal, and Game Products | 0 | 85 | 85 |
| Legumes (`legumes`) | Legumes and Legume Products | 24 | 44 | 68 |
| Meals and Side Dishes (`meals-sides`) | Meals, Entrees, and Side Dishes | 0 | 13 | 13 |
| Nuts and Seeds (`nuts-seeds`) | Nut and Seed Products | 19 | 24 | 43 |
| Pork (`pork`) | Pork Products | 5 | 60 | 65 |
| Poultry (`poultry`) | Poultry Products | 7 | 70 | 77 |
| Sausages and Deli Meats (`sausages-deli`) | Sausages and Luncheon Meats | 14 | 27 | 41 |
| Snacks (`snacks`) | Snacks | 0 | 25 | 25 |
| Soups and Sauces (`soups-sauces`) | Soups, Sauces, and Gravies | 2 | 40 | 42 |
| Spices and Herbs (`spices-herbs`) | Spices and Herbs | 1 | 11 | 12 |
| Sweets (`sweets`) | Sweets | 1 | 45 | 46 |
| Vegetables (`vegetables`) | Vegetables and Vegetable Products | 81 | 144 | 225 |

Nutrient fallbacks used (registry id from the second FDC id): energy from 2047: 268; folate from 1177: 181; sugars from 1063: 131.
Folate left absent (enriched or fortified, no DFE value, so total folate would understate it): `fdc-790146`, `fdc-790276`, `fdc-789890`, `fdc-789951`, `fdc-2758998`.
Portions: 1,757 on 1,039 foods; dropped 588 (mass unit (always available)), 3 (amount missing or 0), 2 (brand in label), 1 (duplicate label).
`catalog.json`: 1,002,102 bytes, SHA-256 `8bb1b064a9fccca659505c3033eb255f58f797b2c7f1f2d4c9222f21ec8f0e9f`.
<!-- catalog-stats:end -->

### Must-include foods

These come from the Cronometer captures (food names and amounts only, read locally). Each one maps to a
generic FDC food. All are present in `catalog.json`. The full rows, with names and portions, are in
`catalog-manifest.json` under `must_include`.

- **Diary day (14 foods):** steel-cut oats, cooked `fdc-173905` (FDC has no cooked steel-cut oats; this is
  oats cooked with water, with the same 234 g cup); banana `fdc-173944`; coffee, brewed `fdc-171890`; 2% milk
  `fdc-746778`; chicken breast, roasted `fdc-171477`; brown rice, cooked `fdc-169704`; broccoli, boiled
  `fdc-169967`; olive oil `fdc-171413`; Atlantic salmon, wild, cooked `fdc-171998`; sweet potato, baked
  `fdc-168483`; spinach, raw `fdc-168462`; Greek yogurt, nonfat `fdc-170894`; almonds `fdc-170567`; apple, raw,
  with skin `fdc-171688`. With these foods the captured day comes to 1,720.5 kcal, 131.2 g protein, 184.0 g
  carbohydrate and 54.2 g fat. Cronometer showed 1,803.8 kcal, 132.4 g, 200.9 g and 55.5 g; its own database
  differs from FDC.
- **Recipe ingredients:** rolled oats `fdc-173904`, chia seeds `fdc-170554`, 2% milk `fdc-746778`, whole milk
  `fdc-746782`, honey `fdc-169640`, maple syrup `fdc-169661`, chicken breast, raw `fdc-171077`, red bell pepper
  `fdc-170108`, soy sauce `fdc-174277`, vegetable (soybean) oil `fdc-172370`, canola oil `fdc-172336`, carrots,
  raw `fdc-170393`, celery, raw `fdc-2346405`, onion, raw `fdc-170000`, onion, cooked `fdc-170001`, lentils,
  boiled `fdc-172421`, vegetable broth `fdc-171583`.
- **"apple" search:** 18 further apple foods, so that a name search for "apple" returns 33 foods (26 with the
  word "apple" or "apples"). FDC's own Foundation + SR Legacy search gives 95 hits.

### Parsed records for env-real-data

`build-catalog.cjs --raw` also writes `raw/fdc/parsed.jsonl` (kind `catalog_foods`, one line per catalog food,
`source_id` = release ID, `page` = `<release dir>/<member root>food.csv`, plus the CSV row references), for
`skills/env/skills/env-real-data/scripts/collect_stats.py`. A dry run (`--app apps/morselog --raw raw/fdc
--parsed raw/fdc/parsed.jsonl`, no `--write`) reported 1,500 `catalog_foods` records from 2 raw files and 0 leaks.

## 2. Default targets (`dri.json`)

### Sources

| ID | Document | URL | Retrieved | SHA-256 |
| :--- | :--- | :--- | :--- | :--- |
| `dga-2020-2025` | *Dietary Guidelines for Americans, 2020-2025* (USDA and HHS, December 2020), PDF, 32,476,619 bytes | https://www.dietaryguidelines.gov/sites/default/files/2021-03/Dietary_Guidelines_for_Americans-2020-2025.pdf | 2026-12-18 04:47 | `b5e602a73985c6f3715948885da967f863b49d4b6273b415381e80ce651ee0f6` |
| `dga-2025-2030` | *Dietary Guidelines for Americans, 2025-2030* (USDA and HHS), PDF, 10 pages, 3,422,452 bytes; linked as the current Guidelines from https://www.dietaryguidelines.gov/ | https://www.realfood.gov/documents/DGA.pdf | 2026-12-18 04:47 | `c34f1bec5c9416265670b7fcb24556bb8616ba95e8de2f2890460b6bbca1a472` |
| (licence) | DietaryGuidelines.gov "Policy and Links" | https://www.dietaryguidelines.gov/policy-and-links | 2026-12-18 04:47 | `782385f97d438d7fa31d3a5f34da1fef036a352017da402f51d7095d2be4a22f` |
| `ods-*` | NIH Office of Dietary Supplements, Health Professional fact sheets (table below) | https://ods.od.nih.gov/factsheets/<Name>-HealthProfessional/ | 2026-12-18 05:42 | below |
| (licence) | ODS Site Policies | https://ods.od.nih.gov/About/Site_Policies.aspx | 2026-12-18 05:42 | `d9d1040297400238b2d9eba1ea46237a206dbdaf2908f74e52e59c04173ed0ac` |

| ODS fact sheet | "Updated" | SHA-256 of the saved HTML | Used for |
| :--- | :--- | :--- | :--- |
| Calcium | June 22, 2026 | `80f631c9495a29017b4fcfa16add2fb3b325c14360f86ecff80559659d0c10b5` | UL (Table 3) |
| Copper | October 18, 2022 | `1b11d505ff1145a2a8bec0b060eb948c1852b4157bd90b9cb388621f52183c91` | RDA (Table 1), UL (Table 3) |
| Folate | November 30, 2022 | `2ee707491b5aeb2971a7a5efcbbafd5173010486a79b69e388b08b81657b64a7` | form-specific UL (Table 3) |
| Iron | September 4, 2025 | `de7c93af10e40bb2adbe3b50e8b5d060b5fa5e79e510602868e3661a7acd39f0` | UL (Table 3) |
| Magnesium | January 6, 2026 | `8710fed9604f6a17485152f96f29a5717be1f53eb5456d696c13c865310a0d2a` | form-specific UL (Table 3) |
| Niacin | November 18, 2022 | `46b98133ade37383fc231ba2691108c990fe8f8031fee04d36da490fd12f9a2b` | form-specific UL (Table 3) |
| Phosphorus | May 4, 2023 | `ac73371642b70549464ed2968662526ee3fca751547bc5059abfc0c80b419a49` | UL (Table 3) |
| Potassium | June 2, 2022 | `efddbb9faec5d5ee7ba35fab85f24a77e3531e53d300feea0cc3d2b82dd3258d` | no UL (cross-check only) |
| Riboflavin | May 11, 2022 | `489ed259f62526e5122e05e6b8889e58162cad4843b6a27d05227547700f114e` | no UL (cross-check only) |
| Selenium | September 4, 2025 | `03395a856644dd5fd53414bb531437831217d1f22fd36b7dd7571fef17834220` | RDA (Table 1), UL (Table 3) |
| Thiamin | February 9, 2023 | `0d0034bbd5a1a4964363cf10a8a6e344b03230cd1b575c4faca78d361a80abfc` | no UL (cross-check only) |
| Vitamin A and Carotenoids | March 10, 2025 | `14ba49954800a39e6e970b8b02e970ca17b29e2781b80ea5bcc5a10a3dc42b98` | form-specific UL (Table 3) |
| Vitamin B12 | July 2, 2025 | `65283f00fd4cb56cc2bf673fd7b2927eaf41362324000f189d644fea08df3559` | no UL (cross-check only) |
| Vitamin B6 | June 16, 2023 | `ba5eb99a65ed1570f3a77cbefa584ba650b156a11d4a836416c61ae27ed276a8` | UL (Table 3) |
| Vitamin C | July 31, 2025 | `678d9d3d7ed6abaf6e2b9d2796d1e735242dbbe2bbca8f7a0c4914751083c7ae` | UL (Table 3) |
| Vitamin D | June 27, 2025 | `f2e0b01a0167d6eaa3d93333b8d7b60185ccf35baf29e74b52fa3bb2ed52c75d` | UL (Table 4); IU to µg factor |
| Vitamin E | October 19, 2026 | `424e77511be73f35ba707b94e5cb2599090d2b451930fcadcaea4211a5c59a9f` | form-specific UL (Table 3) |
| Vitamin K | October 22, 2026 | `9f690c864cf12efd683d40c5d43717acd8dc6ff4499215ec4b56ed42ab2377bc` | no UL (cross-check only) |
| Zinc | January 6, 2026 | `e6676a875dafc1e688795b967e1f50e03cca76eee88a3d0778f1b814f751dab2` | UL (Table 3) |

ODS has no sodium fact sheet (the URL returns 404). The ODS `robots.txt` (SHA-256
`78cc6582a0536a02616ff4d44c2ad4af1b5bffb38d309feb3455f301efd64d0b`) does not disallow `/factsheets/` or
`/About/`. Each sheet was fetched once, with no crawling. nationalacademies.org was not visited, and no NASEM
table, text or layout is reproduced: the ODS rows name the NASEM report that the sheet cites, as text.

**Licences.** DietaryGuidelines.gov, "Policy and Links": "The information presented on DietaryGuidelines.gov
website is considered public domain information. This means it may be freely distributed and copied — but please
include a link to our website and acknowledge USDA and HHS as the source." (see `NOTICE-dga.md`). ODS Site
Policies, "Public Use Policy": "Most of the information available from this site is within the public domain and
unless stated otherwise, may be freely downloaded and reproduced, provided the content has not been changed or
modified." UL values are therefore copied unchanged. The only changes are the unit conversions below, and the
cell as printed is kept beside each value (`printed`).

### What comes from where

| Default | Source | Where |
| :--- | :--- | :--- |
| Minimums (RDA/AI) for carbohydrate, fiber, vitamins A, C, D, E, K, thiamin, riboflavin, niacin, B6, folate, B12, calcium, iron, magnesium, phosphorus, potassium, zinc | DGA 2020-2025 Table A1-2 (pregnancy: A1-3; lactation: A1-4) | PDF pages 146-151 (printed 133-138) |
| Percent of energy: carbohydrate 45-65, fat 20-35 (AMDR), saturated fat below 10 | DGA 2020-2025 Tables A1-2 to A1-4 | same |
| Sodium maximum 2,300 mg (CDRR) | DGA 2020-2025 Tables A1-2 to A1-4 | same |
| Energy by sex, age band and activity (78 rows) | DGA 2020-2025 Table A2-2 | PDF pages 153-154 (printed 140-141) |
| Energy change in pregnancy and lactation (`energy_adjustments`) | DGA 2020-2025 Table A2-3 | PDF page 154 (printed 141) |
| Protein 1.2-1.6 g per kg per day (`per_kg`) | DGA 2025-2030: "Protein serving goals: 1.2–1.6 grams of protein per kilogram of body weight per day, adjusting as needed based on your individual caloric requirements." | PDF page 3 |
| Maximums (ULs): vitamins C, D, B6, calcium, copper, iron, phosphorus, selenium, zinc | ODS fact sheets, UL table, each row with its sheet URL | captions in `dri-sources.json` |
| Minimums for copper and selenium | ODS fact sheets, RDA Table 1 (A1-2 has no row for them) | same |
| Supplement-only ULs: folate (synthetic), magnesium (supplemental), niacin (supplemental), vitamin A (preformed), vitamin E (supplemental alpha-tocopherol) | ODS fact sheets, UL table | `form_specific_uls`, not target sides |

**Groups (18).** Women and men aged 19-30, 31-50, 51-70 and 71+. The A1-2 "51+" column is copied to both
51-70 and 71+, and its footnotes give the 71+ exceptions: "Calcium RDA for males ages 71+ years is 1,200 mg."
and "Vitamin D RDA for males and females ages 71+ years is 800 IU." The ODS tables split at 70/71 too. Then
pregnancy aged 19-30 and 31-50, by trimester (6 groups; only fiber differs between trimesters), and lactation
aged 19-30 and 31-50, at 0-6 and 7-12 months postpartum (4 groups, with identical values within an age band).
Ages 14-18 are not covered.

**Conversions.** Vitamin D: IU ÷ 40 = µg (600 IU = 15 µg, 800 IU = 20 µg). ODS Vitamin D: "1 mcg vitamin D is
equal to 40 IU"; FDC Foundation Foods documentation: "The biological activity of vitamin D is 40 international
units per microgram (IU/μg)." Copper: mcg ÷ 1,000 = mg. "mcg" is written µg.

**Form-specific ULs.** ODS limits these ULs to supplements, fortified foods or one form. Magnesium: "The ULs
only include magnesium from dietary supplements and medications; they do not include magnesium found naturally
in food and beverages." Niacin: "...ULs for niacin that apply only to supplemental niacin...". Vitamin E: "The ULs
apply to all forms of supplemental alpha-tocopherol...". Folate: "...a UL for the synthetic forms of folate
available in dietary supplements and fortified foods". Vitamin A: "These ULs apply only to products from animal
sources and supplements whose vitamin A comes entirely from retinol or its ester forms...". Comparing them with
food totals would be wrong, so they are listed in `form_specific_uls` (with `applies_to`) for display only. The
ULs that are maximums apply to food plus supplements, in the sheets' words: "from food and supplements" for
copper, iron, phosphorus, selenium and zinc, and "apply to both food and supplement intakes" for B6 and C. The
calcium and vitamin D sheets do not limit their ULs to any source.

**Citation note.** The copper UL table's caption cites reference 10, the 1998 B-vitamin report. The sheet's
copper RDA table cites reference 3, the 2001 report that covers copper. The citation is copied as the sheet
gives it.

### Coverage (adults; the same nutrient set for all 18 groups)

| Nutrient | Minimum | Maximum |
| :--- | :--- | :--- |
| protein | 1.2 g/kg (DGA 2025-2030) | 1.6 g/kg (DGA 2025-2030) |
| carbs | RDA (130 g; 175 g pregnancy; 210 g lactation) and 45 % of energy | 65 % of energy |
| fat | 20 % of energy | 35 % of energy |
| saturated | none | 10 % of energy |
| fiber | 14 g per 1,000 kcal level (A1-2 g) | none |
| sodium | none | 2,300 mg CDRR |
| calcium, copper, iron, phosphorus, selenium, zinc, vitamin C, vitamin D, vitamin B6 | RDA | UL (ODS) |
| magnesium, niacin, folate, vitamin A, vitamin E | RDA | none (only a supplement-only UL, shown separately) |
| potassium, vitamin K (AI); thiamin, riboflavin, vitamin B12 (RDA) | yes | none (ODS: no UL established) |
| alcohol, caffeine, water, sugars, monounsaturated, polyunsaturated, trans, cholesterol | none | none ("Not set": no numeric goal in these sources) |

Added sugars (below 10 % of energy in A1-2) have no registry nutrient, because the FDC releases used carry no
added-sugar values, so no row is made. Choline, iodine, linoleic and alpha-linolenic acid are not registry
nutrients.

### Checks

`build-dri.cjs` always checks the transcription's shape: cell counts per column, readable cells, footnote marks,
contiguous A2-2 age bands, one value per group, nutrient and side, the same nutrient set for every group,
minimum below maximum, and units equal to the registry. `--raw` also checks the transcription against the
sources:

- **DGA tables:** each table row is matched, in order, against the `pdftotext -layout` text of its pages, with
  every column, the label words and the goal type. No other row with the same number of values may appear. The
  footnotes, the A2-2 activity definitions, the A2-3 rows and scope sentence, and the protein sentence are
  checked too.
- **ODS sheets:** each table is found by its caption. Every adult row must match cell for cell, and no adult
  row may be left out. The cited NASEM report must match the caption's endnote, and the scope sentence and the
  "Updated" date must appear on the sheet.
- **Files:** the SHA-256 of every raw file.

On 2026-12-18 these checks found one transcription slip (a citation, fixed). The verifier was then
mutation-tested: a changed cell, swapped labels, a dropped row, a changed UL, a changed energy value, a changed
footnote, a changed goal type, a missing age row and a changed protein sentence were each detected. As an
independent cross-check, all 306 DGA micronutrient minimums (17 nutrients x 18 groups) agree with the ODS
sheets' own RDA/AI tables.

## 3. Plausibility bounds (`plausibility.json`)

These are not third-party data. The bounds are copied from the approved proposal
(`proposals/environment/morselog.md`, line 36): "weight 20–350 kg (44–772 lb); systolic 60–260 mmHg, diastolic
30–160 mmHg, with systolic above diastolic; pulse 25–250 bpm; glucose 20–600 mg/dL (1.1–33.3 mmol/L); exercise
duration 1–600 minutes."
