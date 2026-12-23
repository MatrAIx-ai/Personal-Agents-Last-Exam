# Morselog package data: provenance

Every file in `data/` comes from public U.S. government sources or from the approved proposal. No food data
comes from Cronometer. The Cronometer captures were used only to choose which foods must be in the catalog:
the 14 diary foods, the recipe ingredients and an "apple" search. Those diary foods and amounts were made up by
the author for the capture account, and the seed's 2026-11-16 repeats them with FoodData Central values. Raw downloads are kept outside the repository in
a local `<raw>/` folder: `fdc/`, `ods/` and `dga/`. All dates are 2026-12-18
UTC unless stated; the Survey and Branded releases were downloaded on 2026-12-22.

| File | What it is | Built by |
| :--- | :--- | :--- |
| `catalog.json` | 18,770 foods, 5,995 of them branded: nutrients per 100 g (or 100 ml), household portions, FDC IDs | `tools/build-catalog.cjs` |
| `nutrients.json` | The 94-nutrient registry (IDs, units, groups, FDC nutrient IDs) | `tools/build-catalog.cjs` |
| `catalog-manifest.json` | Counts, exclusions, branded categories, foods per nutrient and must-include foods behind the catalog | `tools/build-catalog.cjs` |
| `dri.json` | Default targets (minimums, maximums, percent ranges, energy, protein per kg) | `tools/build-dri.cjs` |
| `dri-sources.json` | Hand transcription of the DGA and ODS tables, with page and table references | by hand, checked by `tools/build-dri.cjs --raw` |
| `plausibility.json` | Bounds for biometric readings and exercise, copied from the proposal | by hand |
| `NOTICE-fdc.md`, `NOTICE-dga.md` | Attribution that the sources ask for | by hand |

Rebuild and check, from `apps/morselog/` (Node 18+, no npm packages; `--raw` for DRI also needs Poppler's
`pdftotext`):

```sh
node tools/build-catalog.cjs --raw <raw>/fdc          # build + check
node tools/build-catalog.cjs --check --raw <raw>/fdc  # rebuild in memory, require identical bytes
node tools/build-catalog.cjs --check                                                    # check the committed files only
node tools/build-dri.cjs --raw <raw>                  # verify the transcription, build + check
node tools/build-dri.cjs --check [--raw <raw>]       # rebuild in memory, require identical bytes
```

## 1. Food catalog: USDA FoodData Central (FDC)

### Sources

| Release ID | Dataset | Release | URL | Retrieved (UTC) | Bytes | SHA-256 |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `fdc-foundation-2026-10` | Foundation Foods | "October 2026 v2 (CSV)", files dated 2026-10-29; "An issue with the CSV download was corrected on 11/19/2026" (server Last-Modified Thu, 19 Nov 2026 14:27:08 GMT) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-10-29.zip | 2026-12-18 05:32 | 4,209,875 | `c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a` |
| `fdc-sr-legacy-2018-04` | SR Legacy | April 2018, final release (server Last-Modified 25 Oct 2023) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip | 2026-12-18 05:31 | 6,074,592 | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` |
| `fdc-survey-2024-10` | Survey Foods (FNDDS 2021-2023) | files dated 2024-10-31 (server Last-Modified Wed, 22 Jan 2025) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip | 2026-12-22 21:38 | 3,325,692 | `5ccc25ec2777a8982fbb61378a42f415316173eb11e48c9a8ba4cb19f5a4f29c` |
| `fdc-branded-2026-10` | Branded Foods | files dated 2026-10-29 (server Last-Modified Thu, 19 Nov 2026) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_branded_food_csv_2026-10-29.zip | 2026-12-22 21:38 | 451,954,262 | `8083c1ee3d64d34b2ce5339bfca691b5c46cc675e51a938a64cb7c7eb9eab5e5` |

The first request for the Foundation archive returned a stale cached copy of the uncorrected file (1,127,612
bytes, Last-Modified 28 Oct 2026, SHA-256 `e396b1ff…ed817`, without `food.csv`, `food_nutrient.csv` or
`food_portion.csv`). It was deleted and fetched again with `Cache-Control: no-cache`, which returned the
corrected v2 file above. Experimental Foods were not downloaded.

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

`tools/build-catalog.cjs` reads the four archives directly (after checking their SHA-256), with Node built-ins
only and no random numbers, so the same bytes always give the same catalog.

1. Every Foundation, SR Legacy and Survey food that passes the rules below, in that order.
2. Then a sample of Branded Foods. A record qualifies when it is sold in the United States, is not discontinued, has
   label data modified since 2021-01-01, names a brand, gives a serving in g or ml with a household measure, and has a
   branded category that maps to a Morselog category. One record is kept per barcode, the latest. The 6,000 places are
   shared among FDC's branded categories in proportion to the square root of their size. Inside a category the brands
   take turns, the brand with the most records first, each giving its most recently modified product.
3. Rules, in this order (a food is counted under the first rule it fails):
   - **Baby food, formula or human milk:** left out, because the App's targets start at age 19.
   - **No food group:** the Survey category "Not included in a food category".
   - **Industrial:** "industrial" in the name.
   - **Negative macro:** energy, protein, fat or carbohydrate below 0 (some Foundation raw meats and fish have a
     negative carbohydrate "by difference").
   - **Missing macro:** energy, protein, fat or carbohydrate absent.
   - **Impossible label (branded only):** more than 905 kcal, or more than 105 g of macronutrients, per 100.
   - **Duplicate name:** names are compared case- and space-insensitively. The earlier release wins, and a
     must-include food wins over the rest of its release.
4. The registry lists every nutrient of Cronometer's nutrient tables. Nutrients are per 100 g, rounded to 4 significant
   digits. A value FDC does not report stays absent, never 0. Where the registry lists several FDC nutrient IDs, the
   first available is used (the fallbacks are counted below). Omega-3 is ALA + EPA + DHA, plus DPA when reported;
   omega-6 is LA + AA; each total is given only when all its named parts are. Vitamin D given only in IU is divided by
   40. Folate is left absent where added folic acid would make total folate understate DFE. Beta-hydroxybutyrate,
   phytate and allulose have no value in any of the four releases, so only a custom food can carry them.
5. Portions come from `food_portion.csv`, with the gram weight FDC gives. Rows are dropped when they have no grams, no
   amount, a mass-only label (such as "1 oz") or a duplicate label. A branded food's portion is its label serving.
6. Branded names are the brand and the product name in title case, with the brand said once and a flavour repeated at
   the end removed.
7. Categories: 22 Morselog categories mapped from FDC food groups, Survey (WWEIA) categories and branded categories.
   Each icon key equals its category ID.

<!-- catalog-stats:start (written by tools/build-catalog.cjs) -->
| Release | FDC's own count | In the archive | Eligible | In the catalog |
| :--- | ---: | ---: | ---: | ---: |
| Foundation Foods (`fdc-foundation-2026-10`) | 424 | 424 | 364 | 363 |
| SR Legacy (`fdc-sr-legacy-2018-04`) | 7,793 | 7,793 | 7,402 | 7,313 |
| Survey (FNDDS) (`fdc-survey-2024-10`) | 5,432 | 5,432 | 5,203 | 5,099 |
| Branded Foods (`fdc-branded-2026-10`) | 2,010,212 | 2,010,212 (443,370 barcodes) | 178,994 | 5,995 |
| **Total** | | | | **18,770** |

Foods removed, by rule (a food is counted under the first rule it fails):

| Rule | Foundation Foods | SR Legacy | Survey (FNDDS) | Branded Foods |
| :--- | ---: | ---: | ---: | ---: |
| baby food, formula or human milk | 0 | 345 | 152 | 0 |
| baby food, supplement or non-food category | 0 | 0 | 0 | 2,765 |
| branded category not mapped | 0 | 0 | 0 | 2,391 |
| duplicate name | 1 | 89 | 104 | 5 |
| industrial item | 0 | 46 | 0 | 0 |
| label data older than 2021-01-01 | 0 | 0 | 0 | 241,775 |
| label values that cannot be right (over 105 g or 905 kcal per 100) | 0 | 0 | 0 | 24 |
| missing energy, protein, fat or carbohydrate | 50 | 0 | 0 | 108 |
| negative carbs value | 10 | 0 | 0 | 0 |
| no brand | 0 | 0 | 0 | 57 |
| no food group | 0 | 0 | 77 | 0 |
| no serving size with a household measure | 0 | 0 | 0 | 13,393 |
| no usable product name | 0 | 0 | 0 | 46 |
| not in the branded sample | 0 | 0 | 0 | 172,999 |
| not sold in the United States, or discontinued | 0 | 0 | 0 | 3,119 |
| oil labelled by volume (its weight is not given) | 0 | 0 | 0 | 876 |

Catalog by category:

| Category | Foundation Foods | SR Legacy | Survey (FNDDS) | Branded Foods | Total |
| :--- | ---: | ---: | ---: | ---: | ---: |
| American Indian and Alaska Native Foods (`native-foods`) | 0 | 165 | 0 | 0 | 165 |
| Baked Goods (`baked-goods`) | 6 | 517 | 527 | 633 | 1,683 |
| Beef (`beef`) | 15 | 946 | 39 | 67 | 1,067 |
| Beverages (`beverages`) | 3 | 366 | 487 | 730 | 1,586 |
| Breakfast Cereals (`cereals`) | 0 | 194 | 89 | 127 | 410 |
| Dairy and Eggs (`dairy-eggs`) | 41 | 273 | 318 | 446 | 1,078 |
| Fats and Oils (`fats-oils`) | 2 | 181 | 77 | 53 | 313 |
| Fish and Seafood (`fish-seafood`) | 22 | 263 | 150 | 151 | 586 |
| Fruits (`fruits`) | 44 | 345 | 113 | 75 | 577 |
| Grains and Pasta (`grains-pasta`) | 72 | 169 | 47 | 141 | 429 |
| Lamb, Veal and Game (`lamb-veal-game`) | 0 | 464 | 31 | 1 | 496 |
| Legumes (`legumes`) | 24 | 288 | 115 | 91 | 518 |
| Meals and Side Dishes (`meals-sides`) | 4 | 498 | 1,498 | 719 | 2,719 |
| Nuts and Seeds (`nuts-seeds`) | 19 | 132 | 78 | 213 | 442 |
| Pork (`pork`) | 5 | 336 | 26 | 63 | 430 |
| Poultry (`poultry`) | 7 | 381 | 221 | 103 | 712 |
| Sausages and Deli Meats (`sausages-deli`) | 14 | 160 | 80 | 218 | 472 |
| Snacks (`snacks`) | 0 | 176 | 232 | 509 | 917 |
| Soups and Sauces (`soups-sauces`) | 2 | 252 | 191 | 656 | 1,101 |
| Spices and Herbs (`spices-herbs`) | 1 | 62 | 0 | 60 | 123 |
| Sweets (`sweets`) | 1 | 357 | 199 | 650 | 1,207 |
| Vegetables (`vegetables`) | 81 | 788 | 581 | 289 | 1,739 |

Foods that report each nutrient:

| Nutrient | Foundation Foods | SR Legacy | Survey (FNDDS) | Branded Foods |
| :--- | ---: | ---: | ---: | ---: |
| Energy | 363 | 7,313 | 5,099 | 5,995 |
| Alcohol | 0 | 4,971 | 5,099 | 0 |
| Ash | 363 | 7,310 | 0 | 5 |
| Beta-Hydroxybutyrate (no FDC value) | 0 | 0 | 0 | 0 |
| Caffeine | 0 | 4,796 | 5,099 | 3 |
| Oxalate | 13 | 0 | 0 | 0 |
| Phytate | 0 | 0 | 0 | 0 |
| Water | 363 | 7,313 | 5,099 | 2 |
| Carbs | 363 | 7,313 | 5,099 | 5,995 |
| Fiber | 200 | 6,783 | 5,099 | 5,232 |
| Insoluble Fiber | 10 | 0 | 0 | 33 |
| Soluble Fiber | 10 | 0 | 0 | 44 |
| Starch | 112 | 1,098 | 0 | 0 |
| Sugars | 140 | 5,561 | 5,099 | 5,731 |
| Allulose (no FDC value) | 0 | 0 | 0 | 0 |
| Fructose | 175 | 1,617 | 0 | 0 |
| Galactose | 78 | 1,471 | 0 | 0 |
| Glucose | 175 | 1,612 | 0 | 0 |
| Lactose | 175 | 1,574 | 0 | 4 |
| Maltose | 175 | 1,584 | 0 | 0 |
| Sucrose | 175 | 1,603 | 0 | 0 |
| Added Sugars | 0 | 0 | 0 | 3,985 |
| Sugar Alcohol | 0 | 0 | 0 | 82 |
| Fat | 363 | 7,313 | 5,099 | 5,995 |
| Monounsaturated | 159 | 6,822 | 5,099 | 731 |
| Polyunsaturated | 144 | 6,824 | 5,099 | 728 |
| Omega-3 (summed) | 58 | 5,294 | 5,099 | 0 |
| ALA | 123 | 6,489 | 5,099 | 0 |
| DHA | 58 | 5,321 | 5,099 | 0 |
| EPA | 58 | 5,362 | 5,099 | 0 |
| Omega-6 (summed) | 115 | 5,850 | 5,099 | 0 |
| AA | 115 | 5,852 | 5,099 | 0 |
| LA | 141 | 6,580 | 5,099 | 0 |
| Saturated | 159 | 6,994 | 5,099 | 5,331 |
| Trans-Fats | 126 | 4,051 | 0 | 5,244 |
| Cholesterol | 79 | 6,948 | 5,099 | 5,277 |
| Phytosterol | 0 | 445 | 0 | 0 |
| Protein | 363 | 7,313 | 5,099 | 5,995 |
| Alanine | 102 | 4,852 | 0 | 2 |
| Arginine | 102 | 4,895 | 0 | 2 |
| Aspartic acid | 102 | 4,698 | 0 | 1 |
| Cystine | 102 | 4,759 | 0 | 2 |
| Glutamic acid | 102 | 4,855 | 0 | 1 |
| Glycine | 102 | 4,852 | 0 | 2 |
| Histidine | 113 | 4,901 | 0 | 1 |
| Hydroxyproline | 86 | 1,406 | 0 | 0 |
| Isoleucine | 113 | 4,909 | 0 | 1 |
| Leucine | 113 | 4,908 | 0 | 1 |
| Lysine | 113 | 4,922 | 0 | 1 |
| Methionine | 113 | 4,920 | 0 | 1 |
| Phenylalanine | 113 | 4,904 | 0 | 1 |
| Proline | 102 | 4,843 | 0 | 2 |
| Serine | 102 | 4,852 | 0 | 2 |
| Threonine | 113 | 4,905 | 0 | 1 |
| Tryptophan | 113 | 4,859 | 0 | 1 |
| Tyrosine | 102 | 4,876 | 0 | 2 |
| Valine | 113 | 4,908 | 0 | 1 |
| B1 (Thiamin) | 207 | 6,924 | 5,099 | 305 |
| B2 (Riboflavin) | 183 | 6,942 | 5,099 | 298 |
| B3 (Niacin) | 213 | 6,923 | 5,099 | 344 |
| B5 (Pantothenic Acid) | 89 | 5,995 | 0 | 84 |
| B6 (Pyridoxine) | 241 | 6,782 | 5,099 | 217 |
| B12 (Cobalamin) | 72 | 6,637 | 5,099 | 194 |
| Biotin | 110 | 0 | 0 | 32 |
| Choline | 37 | 4,185 | 5,099 | 7 |
| Folate | 151 | 6,379 | 5,099 | 8 |
| Vitamin A | 51 | 6,446 | 5,099 | 1,267 |
| Alpha-carotene | 37 | 4,928 | 5,099 | 0 |
| Beta-carotene | 37 | 5,013 | 5,099 | 0 |
| Beta-cryptoxanthin | 37 | 4,917 | 5,099 | 0 |
| Lutein+Zeaxanthin | 29 | 4,870 | 5,099 | 0 |
| Lycopene | 36 | 4,890 | 5,099 | 0 |
| Retinol | 56 | 6,321 | 5,099 | 2 |
| Vitamin C | 103 | 6,860 | 5,099 | 1,583 |
| Vitamin D | 74 | 4,767 | 5,099 | 4,171 |
| Vitamin E | 75 | 5,132 | 5,099 | 4 |
| Beta Tocopherol | 71 | 1,776 | 0 | 0 |
| Delta Tocopherol | 71 | 1,758 | 0 | 0 |
| Gamma Tocopherol | 71 | 1,774 | 0 | 0 |
| Vitamin K | 81 | 4,617 | 5,099 | 40 |
| Calcium | 346 | 7,228 | 5,099 | 5,198 |
| Chromium | 0 | 0 | 0 | 20 |
| Copper | 346 | 6,808 | 5,099 | 58 |
| Fluoride | 0 | 444 | 0 | 0 |
| Iodine | 44 | 0 | 0 | 26 |
| Iron | 346 | 7,233 | 5,099 | 5,192 |
| Magnesium | 346 | 6,941 | 5,099 | 158 |
| Manganese | 346 | 6,211 | 0 | 58 |
| Molybdenum | 51 | 0 | 0 | 18 |
| Phosphorus | 346 | 6,987 | 5,099 | 141 |
| Potassium | 346 | 7,036 | 5,099 | 4,406 |
| Selenium | 150 | 6,398 | 5,099 | 46 |
| Sodium | 345 | 7,230 | 5,099 | 5,988 |
| Zinc | 346 | 6,926 | 5,099 | 152 |

Nutrient fallbacks used (registry id from a later FDC id): vitamin_d from 1110: 878; folate from 1177: 521; ala from 1270: 9,758; la from 1269: 9,987; energy from 2047: 268; cystine from 1232: 84; sugars from 1063: 135.
Folate left absent (added folic acid or label data without a DFE value, so total folate would understate it): 243 foods.
Portions: 31,672 on 17,371 foods; dropped 5,388 (not a household measure), 3,314 (mass unit (always available)), 11 (duplicate label), 16 (amount missing or 0).
Label values given per 100 ml: 821 branded foods; their servings are exact, and a weight typed in grams or ounces counts 1 ml as 1 g.
`catalog.json`: 7,074,610 bytes, SHA-256 `30d6d34dd5dffbb44f929d4ec14f925dbb266eaab272a08f0b7f520f76eeabdd`.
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
- **"apple" search:** 18 further apple foods. In the catalog, 219 names have the word "apple" or "apples".

### Parsed records for env-real-data

`build-catalog.cjs --raw` also writes `raw/fdc/parsed.jsonl` (kind `catalog_foods`, one line per catalog food,
`source_id` = release ID, `page` = `<release dir>/<member root>food.csv`, plus the CSV row references), for
`skills/env/skills/env-real-data/scripts/collect_stats.py`.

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
